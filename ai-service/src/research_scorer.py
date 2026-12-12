import math
import threading

import numpy as np

from src import config
from src.data_loader import load_reference_products
from src.demand_model import predict_linear
from src.demand_model_store import DemandModelError, load_linear_model
from src.demand_signal import demand_problems, demand_value
from src.product_guard import ensure_product_allowed
from src.embedder import embed_products, load_embeddings, load_model
from src.scoring import margin, profit_score, raw_competition, total_scores
from src.request_fields import read_number, read_text
from src.query_glossary import english_hints, load_glossary
from src.name_translator import load_names_vi
from src.score_explainer import explain, load_templates
from src.similarity import most_similar_to


class ResearchInputError(Exception):
    """Request không hợp lệ (ứng với HTTP 422)."""


class ResearchDataError(Exception):
    """Dữ liệu tham chiếu không dùng được (embedding lệch với danh sách sản phẩm)."""


def parse_request(request):
    """Kiểm tra request của POST /research/score (Contract V2.3) và trả về các giá trị đã làm sạch.
    category và sources không tham gia tính điểm; category chỉ được kiểm kiểu và đưa vào bộ chặn sản phẩm cấm."""
    if not isinstance(request, dict):
        raise ResearchInputError("body phải là một đối tượng JSON")
    if request.get("productId") is None:
        raise ResearchInputError("thiếu productId")
    if request.get("category") is not None and not isinstance(request["category"], str):
        raise ResearchInputError("category phải là chuỗi hoặc null")
    if request.get("referenceId") is not None and not isinstance(request["referenceId"], str):
        raise ResearchInputError("referenceId phải là chuỗi hoặc null")
    return {
        "referenceId": request.get("referenceId"),
        "category": (request.get("category") or "").strip(),
        "productId": request["productId"],
        "name": read_text(request, "name", True, ResearchInputError),
        "description": read_text(request, "description", False, ResearchInputError),
        "price": read_number(request, "price", True, ResearchInputError),
        "cost": read_number(request, "cost", False, ResearchInputError),
    }


def _fixed_range(values):
    return round(float(min(values)), config.RESEARCH_RANGE_DECIMALS), \
        round(float(max(values)), config.RESEARCH_RANGE_DECIMALS)


def _scale(value, low, high):
    if high == low:
        return 0.0
    return float(np.clip((value - low) / (high - low), 0, 1))


def _round_score(value):
    return round(float(np.clip(value, 0, config.RESEARCH_SCORE_SCALE)), config.RESEARCH_SCORE_DECIMALS)


def overall_score(profit, demand, competition):
    """overallScore (thang 0..100, làm tròn) từ ba thành phần 0..1 theo công thức C.1. Dùng chung cho /research/score
    và /research/what-if để hai nơi luôn ra cùng một điểm."""
    overall = total_scores({
        config.COMPONENT_PROFIT: np.array([profit]),
        config.COMPONENT_DEMAND: np.array([demand]),
        config.COMPONENT_COMPETITION: np.array([1 - competition]),
    })[0]
    return _round_score(overall * config.RESEARCH_SCORE_SCALE)


class ResearchScorer:
    """Chấm điểm một sản phẩm người dùng so với bộ sản phẩm tham chiếu CJ (config.REFERENCE_PRODUCT_PATHS).
    Sản phẩm người dùng không được ghép vào bộ tham chiếu, nên chấm điểm không làm đổi kết quả của lần khác.
    Khoảng min..max của D (log tốc độ niêm yết) và C (độ giống) tính từ chính bộ tham chiếu khi khởi tạo."""

    def __init__(self, model, products, vectors, pids, glossary=None, names_vi=None):
        if pids != [str(p[config.PRODUCT_ID_FIELD]) for p in products]:
            raise ResearchDataError("embedding lệch với danh sách sản phẩm, cần tạo lại embedding")
        self._glossary = glossary or {}
        self._names_vi = names_vi or {}         # {pid: tên tiếng Việt}, chỉ để hiển thị trong similarProducts
        self._model = model
        self._products = products
        self._index_by_pid = {str(p[config.PRODUCT_ID_FIELD]): i for i, p in enumerate(products)}
        self._vectors = vectors
        self._lock = threading.Lock()
        problems = demand_problems(products)
        if problems:
            raise ResearchDataError(f"{len(problems)} sản phẩm tham chiếu không tính được D: " + "; ".join(problems[:5]))
        self._demand = [demand_value(p) for p in products]     # log tốc độ niêm yết/tháng, xem src/demand_signal.py
        if config.DEMAND_SOURCE not in config.DEMAND_SOURCES:
            raise ResearchDataError(f"DEMAND_SOURCE = {config.DEMAND_SOURCE!r}, chỉ nhận {list(config.DEMAND_SOURCES)}")
        self._demand_model = None
        demand_values = self._demand
        if config.DEMAND_SOURCE == config.DEMAND_SOURCE_MODEL:
            # D lấy từ model A: khoảng min..max đo trên dự đoán của chính bộ tham chiếu (cùng nguyên tắc với cách cũ)
            try:
                self._demand_model = load_linear_model(config.DEMAND_MODEL_PATH, config.EMBEDDING_MODEL_NAME, vectors.shape[1])
            except DemandModelError as e:
                raise ResearchDataError(str(e))
            demand_values = predict_linear(vectors, *self._demand_model)
        self.demand_range = _fixed_range(demand_values)
        self.competition_range = _fixed_range(raw_competition(vectors))

    @classmethod
    def load(cls):
        load_templates()            # file mẫu câu giải thích sai thì không khởi động, kể cả khi đang tắt giải thích
        products = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
        vectors, pids = load_embeddings(config.EMBEDDINGS_PATH)
        return cls(load_model(config.EMBEDDING_MODEL_NAME), products, vectors, pids, load_glossary(config.QUERY_GLOSSARY_PATH),
                   load_names_vi())

    @property
    def model(self):
        """Model embedding đã nạp, để phần khác (chatbot) dùng chung, không nạp lần hai."""
        return self._model

    def _embed(self, name, description):
        hints = ". ".join(english_hints(name, self._glossary))
        description = ". ".join(part for part in (description, hints) if part)
        item = {config.NAME_FIELD: name, config.CLEAN_DESCRIPTION_KEY: description}
        with self._lock:
            return embed_products(
                self._model, [item], config.EMBED_TEXT_FIELDS,
                config.EMBED_TEXT_SEPARATOR, config.EMBED_NOISE_PHRASES)[0]

    def components(self, request, exclude_index=None):
        """Ba thành phần của điểm (mỗi cái 0..1) cùng 5 sản phẩm giống nhất: {item, neighbors, profit, demand, competition,
        predictedRate}. D lấy từ 5 sản phẩm giống nhất hoặc từ model A tùy config.DEMAND_SOURCE; C và neighbors luôn từ bộ tham chiếu.
        Dùng chung cho score(), phân tích độ nhạy trọng số và giải thích điểm, để mọi nơi tính P, D, C cùng một cách.
        Loại một sản phẩm tham chiếu khỏi láng giềng (cả similarProducts lẫn C, và D khi D lấy từ láng giềng) khi request có referenceId
        (Contract V2.5: sản phẩm lấy từ kho không tự so với chính nó). referenceId lạ thì bỏ qua, không báo lỗi.
        exclude_index (vị trí trực tiếp) dùng để đối chiếu điểm của bộ tham chiếu và được ưu tiên hơn referenceId."""
        item = parse_request(request)
        ensure_product_allowed({config.NAME_FIELD: item["name"], config.CATEGORY_NAME_FIELD: item["category"],
                                config.CLEAN_DESCRIPTION_KEY: item["description"]})   # sản phẩm cấm thì không chấm điểm
        if exclude_index is None:
            exclude_index = self._index_by_pid.get(item["referenceId"])
        query = self._embed(item["name"], item["description"])
        neighbors = most_similar_to(self._vectors, query, config.RESEARCH_NEIGHBOR_COUNT, exclude_index)
        if self._demand_model is None:
            demand_raw, predicted_rate = np.mean([self._demand[i] for i, _ in neighbors]), None
        else:
            demand_raw = float(predict_linear(query, *self._demand_model))
            predicted_rate = max(math.expm1(demand_raw), 0.0)       # đổi log(1 + tốc độ) về lượt niêm yết mỗi tháng

        return {
            "item": item,
            "neighbors": neighbors,
            "profit": float(profit_score([margin(item["price"], item["cost"])])[0]),
            "demand": _scale(demand_raw, *self.demand_range),
            "predictedRate": predicted_rate,           # chỉ có khi D lấy từ model A, để câu giải thích nêu số dự đoán
            "competition": _scale(np.mean([s for _, s in neighbors]), *self.competition_range),
        }

    def _similar_product(self, index, similarity):
        """Một phần tử similarProducts. nameVi chỉ có khi bật RESEARCH_INCLUDE_SIMILAR_NAME_VI và sản phẩm đã có bản dịch."""
        product = self._products[index]
        pid = str(product[config.PRODUCT_ID_FIELD])
        entry = {
            "referenceId": pid,
            "name": product[config.NAME_FIELD],
            "similarityScore": round(float(np.clip(similarity, 0, 1)), config.RESEARCH_SIMILARITY_DECIMALS),
        }
        if config.RESEARCH_INCLUDE_SIMILAR_NAME_VI and self._names_vi.get(pid):
            entry[config.RESEARCH_SIMILAR_NAME_VI_FIELD] = self._names_vi[pid]
        return entry

    def score(self, request, exclude_index=None):
        """Response của POST /research/score (Contract C.1). Cách loại sản phẩm tham chiếu: xem components()."""
        parts = self.components(request, exclude_index)
        item, neighbors, competition = parts["item"], parts["neighbors"], parts["competition"]

        scale = config.RESEARCH_SCORE_SCALE
        result = {
            "productId": item["productId"],
            "competitivenessScore": _round_score((1 - competition) * scale),
            "similarProducts": [self._similar_product(i, s) for i, s in neighbors],
            "overallScore": overall_score(parts["profit"], parts["demand"], competition),
        }
        if config.RESEARCH_INCLUDE_EXPLANATION:
            items, sentences = explain(parts, result["overallScore"], [self._products[i] for i, _ in neighbors])
            result[config.EXPLAIN_BREAKDOWN_FIELD] = items
            result[config.EXPLAIN_SENTENCES_FIELD] = sentences
        return result
