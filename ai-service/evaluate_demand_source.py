"""Đo tác động của việc đổi nguồn D từ "neighbors" sang "model" trên bộ tham chiếu (chạy trước khi quyết định bật công tắc).
Chạy: python evaluate_demand_source.py      (không gọi mạng; khoảng 1 phút vì phải nạp model embedding)
Cần data/models/demand_model.json (python export_demand_model.py).

140 sản phẩm tham chiếu có nhãn thật (tốc độ niêm yết) và model A không nằm trong dữ liệu train, nên đây là phép thử "chưa từng thấy"
đúng với những gì dịch vụ chấm: mỗi sản phẩm được chấm như lúc xuất Kho (loại chính nó khỏi láng giềng). Đo riêng trang sức (Kho toàn
trang sức) và ngành khác. Kết quả in ra và ghi vào data/eval/results/demand_source_impact.json."""
import json
from datetime import datetime

import numpy as np

from src import config
from src.data_loader import load_reference_products
from src.demand_model import bootstrap_difference, rank_correlation
from src.demand_signal import demand_value
from src.embedder import load_embeddings, load_model
from src.query_glossary import load_glossary
from src.research_scorer import ResearchScorer
from src.score_evaluation import reference_request, top_overlap


def build(source, model, products, vectors, pids, glossary):
    config.DEMAND_SOURCE = source
    return ResearchScorer(model, products, vectors, pids, glossary)


def rho(a, b):
    value = rank_correlation(a, b)
    return None if value is None else round(value, config.DEMAND_MODEL_DECIMALS)


def main():
    model = load_model(config.EMBEDDING_MODEL_NAME)
    products = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
    vectors, pids = load_embeddings(config.EMBEDDINGS_PATH)
    glossary = load_glossary(config.QUERY_GLOSSARY_PATH)
    original = config.DEMAND_SOURCE
    try:
        old = build("neighbors", model, products, vectors, pids, glossary)
        new = build(config.DEMAND_SOURCE_MODEL, model, products, vectors, pids, glossary)
    finally:
        config.DEMAND_SOURCE = original

    truth = np.array([demand_value(p) for p in products])
    requests = [reference_request(p) for p in products]
    parts_old = [old.components(r) for r in requests]
    parts_new = [new.components(r) for r in requests]
    d_old, d_new = np.array([p["demand"] for p in parts_old]), np.array([p["demand"] for p in parts_new])
    c = np.array([p["competition"] for p in parts_old])
    s_old = np.array([old.score(r)["overallScore"] for r in requests])
    s_new = np.array([new.score(r)["overallScore"] for r in requests])

    jewelry = np.array([p[config.CATEGORY_NAME_FIELD].startswith(config.JEWELRY_ROOT_CATEGORY) for p in products])
    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"), "products": len(products),
              "demandRange": {"neighbors": old.demand_range, "model": new.demand_range}, "demandVsTruth": {}}
    print(f"Khoảng D: neighbors {old.demand_range} | model {new.demand_range}")
    print("Spearman giữa D và nhãn thật (tốc độ niêm yết), chưa từng thấy:")
    for name, mask in (("all", np.ones(len(products), bool)), ("jewelry", jewelry), ("other", ~jewelry)):
        entry = {"count": int(mask.sum()), "neighbors": rho(truth[mask], d_old[mask]), "model": rho(truth[mask], d_new[mask])}
        diff = bootstrap_difference(truth[mask], d_new[mask], d_old[mask], rank_correlation, config.DEMAND_BOOTSTRAP_ROUNDS,
                                    config.DEMAND_CI_LEVEL, config.DEMAND_MODEL_SEED)
        entry["difference"] = None if diff is None else {k: (round(v, config.DEMAND_MODEL_DECIMALS) if isinstance(v, float) else v)
                                                         for k, v in diff.items()}
        report["demandVsTruth"][name] = entry
        verdict = ("" if diff is None else f" | model − neighbors {diff['difference']:+.3f} [{diff['low']:+.3f}; {diff['high']:+.3f}] "
                   + ("KHÁC BIỆT THẬT" if diff["excludesZero"] else "chưa phân biệt được với ngẫu nhiên"))
        print(f"  {name:<8}({entry['count']:>3} sản phẩm): neighbors {entry['neighbors']} | model {entry['model']}{verdict}")

    report["spread"] = {"stdDemandNeighbors": round(float(d_old.std()), config.DEMAND_MODEL_DECIMALS),
                        "stdDemandModel": round(float(d_new.std()), config.DEMAND_MODEL_DECIMALS),
                        "stdOneMinusC": round(float((1 - c).std()), config.DEMAND_MODEL_DECIMALS),
                        "corrDemandWithOneMinusCNeighbors": rho(d_old, 1 - c), "corrDemandWithOneMinusCModel": rho(d_new, 1 - c)}
    report["overallScore"] = {"spearmanOldVsNew": rho(s_old, s_new),
                              "meanAbsChange": round(float(np.abs(s_old - s_new).mean()), 2),
                              "maxAbsChange": round(float(np.abs(s_old - s_new).max()), 2),
                              "meanOld": round(float(s_old.mean()), 2), "meanNew": round(float(s_new.mean()), 2),
                              f"top{config.EVAL_TOP_N}Overlap": top_overlap(s_old, s_new, config.EVAL_TOP_N)}
    print("Độ lệch chuẩn và tương quan của D:", report["spread"])
    print("Điểm tổng cũ so với mới:", report["overallScore"])

    config.DEMAND_SOURCE_IMPACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.DEMAND_SOURCE_IMPACT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"Đã ghi {config.DEMAND_SOURCE_IMPACT_PATH}")


if __name__ == "__main__":
    main()
