"""Giải thích điểm Research: chia overallScore thành phần đóng góp của lợi nhuận, nhu cầu thị trường, cạnh tranh, kèm vài câu
tiếng Việt ghép từ mẫu (data/explain/score_explain_vi.json). Không gọi Gemini: cùng đầu vào luôn ra cùng câu."""
import bisect
import json
import math
import statistics

from src import config
from src.demand_signal import listing_rate
from src.scoring import margin

_templates = None


def vi_number(value, decimals):
    """Số kiểu Việt Nam: dấu phẩy thập phân (48,6)."""
    return f"{value:.{decimals}f}".replace(".", ",")


def level_index(value):
    """0, 1, 2 theo EXPLAIN_LEVEL_THRESHOLDS (dưới ngưỡng đầu là 0, từ ngưỡng cuối trở lên là 2)."""
    return bisect.bisect_right(config.EXPLAIN_LEVEL_THRESHOLDS, value)


_SAMPLE_FACTS = {"overall": "1", "weakest": "x", "points": "1", "maxPoints": "1", "margin": "1", "rate": "1",
                 "similarity": "1"}


def validate_templates(templates):
    """Danh sách lỗi của file mẫu câu (rỗng là dùng được). Kiểm cả việc mỗi câu điền được số, để lỗi lộ ra lúc khởi động
    chứ không phải lúc người dùng đang chấm điểm."""
    problems = []
    levels = templates.get("levels", [])
    if len(levels) != len(config.EXPLAIN_LEVEL_THRESHOLDS) + 1:
        problems.append(f"levels cần {len(config.EXPLAIN_LEVEL_THRESHOLDS) + 1} tên mức, đang có {levels}")
    texts = [("summary", templates.get("summary")), ("summaryNoWeakness", templates.get("summaryNoWeakness"))]
    components = templates.get("components", {})
    for name in config.EXPLAIN_COMPONENT_KEYS:
        comp = components.get(name)
        if not isinstance(comp, dict):
            problems.append(f"thiếu thành phần {name}")
            continue
        if not comp.get("label") or not isinstance(comp.get("inverted"), bool):
            problems.append(f"{name}: cần label và inverted (true/false)")
        for level in levels:
            texts.append((f"{name}.sentences.{level}", comp.get("sentences", {}).get(level)))
            if name == "demand":     # câu dùng khi D lấy từ model A (config.DEMAND_SOURCE = "model")
                texts.append((f"demand.modelSentences.{level}", comp.get("modelSentences", {}).get(level)))
        for level, hint in comp.get("hints", {}).items():
            if level not in levels:
                problems.append(f"{name}.hints: mức {level!r} không có trong levels")
            texts.append((f"{name}.hints.{level}", hint))
    profit = components.get("profit", {})
    texts += [(f"profit.{k}", profit.get(k)) for k in ("missingCost", "loss", "missingCostHint")]
    for where, text in texts:
        if not isinstance(text, str) or not text:
            problems.append(f"thiếu câu {where}")
            continue
        try:
            text.format(**_SAMPLE_FACTS)
        except (KeyError, IndexError, ValueError) as e:
            problems.append(f"{where}: chỗ trống không hợp lệ ({e})")
    return problems


def load_templates():
    """Đọc và kiểm file mẫu câu một lần; sai thì ném ValueError (dịch vụ không khởi động)."""
    global _templates
    if _templates is None:
        templates = json.loads(config.EXPLAIN_TEMPLATES_PATH.read_text(encoding="utf-8"))
        problems = validate_templates(templates)
        if problems:
            raise ValueError(f"{config.EXPLAIN_TEMPLATES_PATH.name}: " + "; ".join(problems))
        _templates = templates
    return _templates


def split_points(raw_points, total):
    """Làm tròn từng phần tới 0,01 sao cho cộng lại đúng bằng total (đã làm tròn). Phần lẻ còn thiếu hoặc dư
    được chia cho các phần có phần thập phân lớn nhất (hoặc nhỏ nhất), mỗi phần lệch tối đa 0,01."""
    cents = [p * 100 for p in raw_points]
    floors = [math.floor(c) for c in cents]
    remaining = round(total * 100) - sum(floors)
    order = sorted(range(len(cents)), key=lambda i: cents[i] - floors[i], reverse=remaining > 0)
    for i in order[:abs(remaining)]:
        floors[i] += 1 if remaining > 0 else -1
    return [f / 100 for f in floors]


def breakdown(parts, overall_score, templates):
    """scoreBreakdown: một mục cho mỗi thành phần, theo thứ tự EXPLAIN_COMPONENT_KEYS.
    score là giá trị 0..1 dùng để tính điểm (với cạnh tranh là 1 - C); level là mức của chính đại lượng ghi ở label
    (với cạnh tranh: mức cạnh tranh, Cao là bất lợi)."""
    scale = config.RESEARCH_SCORE_SCALE
    goodness = {"profit": parts["profit"], "demand": parts["demand"], "competition": 1 - parts["competition"]}
    measured = {"profit": parts["profit"], "demand": parts["demand"], "competition": parts["competition"]}
    names = list(config.EXPLAIN_COMPONENT_KEYS)
    weights = [config.SCORE_WEIGHTS[config.EXPLAIN_COMPONENT_KEYS[n]] for n in names]
    points = split_points([w * goodness[n] * scale for n, w in zip(names, weights)], overall_score)
    levels = templates["levels"]
    return [{
        "component": n,
        "label": templates["components"][n]["label"],
        "score": round(goodness[n], config.EXPLAIN_VALUE_DECIMALS),
        "weight": w,
        "points": p,
        "maxPoints": round(w * scale, config.RESEARCH_SCORE_DECIMALS),
        "level": levels[level_index(measured[n])],
    } for n, w, p in zip(names, weights, points)]


def _is_bad(entry, templates):
    """Mức hiện tại có câu gợi ý (nghĩa là bất lợi) hay không."""
    return entry["level"] in templates["components"][entry["component"]].get("hints", {})


def explanations(parts, items, neighbor_products, overall_score, templates):
    """Các câu giải thích: một câu tóm tắt, một câu cho mỗi thành phần, và tối đa hai câu gợi ý."""
    comps = templates["components"]
    item = parts["item"]
    by_name = {e["component"]: e for e in items}
    missing_cost = item["cost"] is None or item["price"] <= 0
    sentences = []

    candidates = [e for e in items if not (missing_cost and e["component"] == "profit")]
    weakest = max(candidates, key=lambda e: e["maxPoints"] - e["points"])
    if any(_is_bad(e, templates) for e in items):
        sentences.append(templates["summary"].format(
            overall=vi_number(overall_score, config.RESEARCH_SCORE_DECIMALS), weakest=weakest["label"],
            points=vi_number(weakest["points"], config.RESEARCH_SCORE_DECIMALS),
            maxPoints=vi_number(weakest["maxPoints"], 0)))
    else:
        sentences.append(templates["summaryNoWeakness"].format(
            overall=vi_number(overall_score, config.RESEARCH_SCORE_DECIMALS)))

    profit = comps["profit"]
    raw_margin = margin(item["price"], item["cost"])
    if missing_cost:
        sentences.append(profit["missingCost"].format(maxPoints=vi_number(by_name["profit"]["maxPoints"], 0)))
    elif raw_margin <= 0:
        sentences.append(profit["loss"])
    else:
        sentences.append(profit["sentences"][by_name["profit"]["level"]].format(
            margin=vi_number(raw_margin * 100, config.EXPLAIN_PERCENT_DECIMALS)))

    predicted_rate = parts.get("predictedRate")
    if predicted_rate is not None:       # D lấy từ model A: nêu số model dự đoán
        demand_sentence = comps["demand"]["modelSentences"][by_name["demand"]["level"]].format(
            rate=vi_number(predicted_rate, config.EXPLAIN_RATE_DECIMALS))
    else:                                # D lấy từ láng giềng: nêu tốc độ niêm yết thật của các sản phẩm giống
        rate = statistics.median(listing_rate(p) for p in neighbor_products)
        demand_sentence = comps["demand"]["sentences"][by_name["demand"]["level"]].format(
            rate=vi_number(rate, config.EXPLAIN_RATE_DECIMALS))
    sentences.append(demand_sentence)
    similarity = statistics.mean(s for _, s in parts["neighbors"])
    sentences.append(comps["competition"]["sentences"][by_name["competition"]["level"]].format(
        similarity=vi_number(similarity, config.EXPLAIN_SIMILARITY_DECIMALS)))

    hint = comps[weakest["component"]].get("hints", {}).get(weakest["level"])
    if hint:
        sentences.append(hint)
    loss_hint = profit.get("hints", {}).get(by_name["profit"]["level"])
    if not missing_cost and raw_margin <= 0 and loss_hint and loss_hint != hint:
        sentences.append(loss_hint)          # bán lỗ luôn được nhắc, kể cả khi phần yếu nhất là thành phần khác
    if missing_cost:
        sentences.append(profit["missingCostHint"])
    return sentences


def explain(parts, overall_score, neighbor_products):
    """(scoreBreakdown, explanations) cho một lần chấm. parts là kết quả ResearchScorer.components;
    neighbor_products là 5 sản phẩm tham chiếu giống nhất (để nêu tốc độ niêm yết thật của chúng)."""
    templates = load_templates()
    items = breakdown(parts, overall_score, templates)
    return items, explanations(parts, items, neighbor_products, overall_score, templates)
