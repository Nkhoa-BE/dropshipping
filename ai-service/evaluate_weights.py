"""Phân tích độ nhạy của trọng số điểm Research: đổi trọng số thì thứ hạng sản phẩm thay đổi bao nhiêu.
Chạy: python evaluate_weights.py      (không gọi mạng; khoảng 30 giây vì phải nạp model embedding)

Đọc các bộ trọng số trong data/eval/weight_scenarios.json, so từng bộ với bộ đang dùng (config.SCORE_WEIGHTS)
trên hai tập: 140 sản phẩm tham chiếu và 49 sản phẩm Kho. Mỗi sản phẩm được chấm đúng như lúc xuất Kho
(loại chính nó khỏi tập so sánh). Kết quả in ra và ghi vào data/eval/results/weight_sensitivity.json."""
import json
from datetime import datetime

from src import config
from src.data_loader import load_reference_products
from src.research_scorer import ResearchScorer
from src.score_evaluation import component_matrix, describe_components, sensitivity


def main():
    scorer = ResearchScorer.load()
    scenarios = json.loads(config.WEIGHT_SCENARIOS_PATH.read_text(encoding="utf-8"))["scenarios"]
    sets = {
        "reference": load_reference_products(config.REFERENCE_PRODUCT_PATHS),
        "catalog": json.loads(config.PROCESSED_PRODUCTS_PATH.read_text(encoding="utf-8")),
    }
    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"),
              "baseWeights": config.SCORE_WEIGHTS,
              "catalogScoreUsesSourceCost": config.CATALOG_SCORE_USES_SOURCE_COST,
              "demandRange": scorer.demand_range, "competitionRange": scorer.competition_range, "sets": {}}
    for name, products in sets.items():
        matrix = component_matrix(scorer, products)
        results = sensitivity(matrix, config.SCORE_WEIGHTS, scenarios, config.EVAL_TOP_N)
        report["sets"][name] = {"count": len(products), **describe_components(matrix), "scenarios": results}

        print(f"\n=== {name}: {len(products)} sản phẩm ===")
        info = report["sets"][name]
        for comp, s in info["components"].items():
            print(f"  {comp:18s} min {s['min']}  max {s['max']}  độ lệch chuẩn {s['std']}")
        print(f"  Spearman giữa D và (1 - C): {info['spearmanDemandVsLowCompetition']}")
        print(f"  {'Bộ trọng số':45s} {'Spearman':>9s}  trùng top {config.EVAL_TOP_N}")
        for r in results:
            print(f"  {r['name']:45s} {str(r['spearman']):>9s}  {r['topOverlap']}/{r['topN']}")

    config.WEIGHT_SENSITIVITY_RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.WEIGHT_SENSITIVITY_RESULT_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"\nĐã ghi {config.WEIGHT_SENSITIVITY_RESULT_PATH}")


if __name__ == "__main__":
    main()
