"""Đo độ đúng của 5 sản phẩm tương tự (similarProducts) với câu hỏi tiếng Việt, có và không có bảng dịch Việt-Anh, cho báo cáo Chương 4.
Chạy: python evaluate_research.py      (không gọi mạng, khoảng 1 phút vì phải nạp model embedding)

Bộ câu hỏi: data/eval/research_eval_cases.json. Mỗi câu lấy 5 sản phẩm gần nhất trong bộ tham chiếu (cùng đường đi với
ResearchScorer.components); một vị trí đúng khi nhãn của sản phẩm trả về trùng nhãn mong đợi:
  - labelBy "category": nhãn = đoạn cuối đường dẫn danh mục CJ (đúng LOẠI: nhẫn, bông tai...);
  - labelBy "group": nhãn = nhóm ngành lớn (đúng NGÀNH), dễ hơn đúng loại nên hai số không so với nhau.
Nhãn lấy từ dữ liệu CJ, không phải người chấm. Kết quả in ra và ghi vào data/eval/results/research_eval.json."""
import json
from collections import defaultdict
from datetime import datetime

from src import config
from src.data_loader import load_reference_products
from src.embedder import load_embeddings, load_model
from src.query_glossary import load_glossary
from src.research_scorer import ResearchScorer

MODES = ("withoutGlossary", "withGlossary")


def category_label(product):
    return str(product.get(config.CATEGORY_NAME_FIELD) or "").split(config.CATEGORY_PATH_SEPARATOR)[-1]


def group_labels(products):
    """{pid: nhóm ngành}: sản phẩm trong PROCESSED_PRODUCTS_PATH là trang sức, hàng thêm lấy `group` trong nhật ký lấy hàng CJ."""
    jewelry = {str(p[config.PRODUCT_ID_FIELD]) for p in json.loads(config.PROCESSED_PRODUCTS_PATH.read_text(encoding="utf-8"))}
    log = json.loads(config.CJ_EXTRA_LOG_PATH.read_text(encoding="utf-8"))
    labels = {pid: entry["group"] for entry in log["categories"] for pid in entry["kept"]}
    labels.update({pid: config.RESEARCH_EVAL_JEWELRY_GROUP for pid in jewelry})
    missing = [str(p[config.PRODUCT_ID_FIELD]) for p in products if str(p[config.PRODUCT_ID_FIELD]) not in labels]
    if missing:
        raise SystemExit(f"{len(missing)} sản phẩm tham chiếu không có nhãn ngành (cj_extra_fetch_log.json lệch với dữ liệu): {missing[:5]}")
    return labels


def run_set(scorer, case_set, label_of, products):
    """Kết quả một bộ câu hỏi với một scorer: tổng vị trí đúng, từng câu (kèm 5 sản phẩm trả về) và tỷ lệ theo nhãn mong đợi."""
    per_case, by_label = [], defaultdict(lambda: [0, 0])
    for case in case_set["cases"]:
        request = {**config.RESEARCH_EVAL_REQUEST, "name": case["name"], "description": case["description"]}
        neighbors = scorer.components(request)["neighbors"]
        found = [{"name": products[i][config.NAME_FIELD], "label": label_of(products[i]),
                  "correct": label_of(products[i]) == case["expected"]} for i, _ in neighbors]
        correct = sum(n["correct"] for n in found)
        by_label[case["expected"]][0] += correct
        by_label[case["expected"]][1] += len(found)
        per_case.append({"id": case["id"], "expected": case["expected"], "correct": correct, "neighbors": found})
    positions = sum(len(c["neighbors"]) for c in per_case)
    total = sum(c["correct"] for c in per_case)
    return {"correct": total, "positions": positions, "rate": round(total / positions, 3),
            "byExpected": {k: {"correct": c, "positions": n} for k, (c, n) in sorted(by_label.items())}, "perCase": per_case}


def main():
    spec = json.loads(config.RESEARCH_EVAL_CASES_PATH.read_text(encoding="utf-8"))
    products = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
    vectors, pids = load_embeddings(config.EMBEDDINGS_PATH)
    model = load_model(config.EMBEDDING_MODEL_NAME)
    glossary = load_glossary(config.QUERY_GLOSSARY_PATH)
    scorers = {"withoutGlossary": ResearchScorer(model, products, vectors, pids),
               "withGlossary": ResearchScorer(model, products, vectors, pids, glossary)}
    groups = group_labels(products)
    label_makers = {config.RESEARCH_EVAL_LABEL_BY_CATEGORY: category_label,
                    config.RESEARCH_EVAL_LABEL_BY_GROUP: lambda p: groups[str(p[config.PRODUCT_ID_FIELD])]}

    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"),
              "setup": {"referenceProducts": len(products), "glossaryEntries": len(glossary), "neighborsPerQuery": config.RESEARCH_NEIGHBOR_COUNT,
                        "cases": config.RESEARCH_EVAL_CASES_PATH.relative_to(config.BASE_DIR).as_posix(), "author": spec["author"]},
              "sets": {}}
    for case_set in spec["sets"]:
        label_of = label_makers[case_set["labelBy"]]
        results = {mode: run_set(scorers[mode], case_set, label_of, products) for mode in MODES}
        report["sets"][case_set["id"]] = {"title": case_set["title"], "note": case_set["note"], "cases": len(case_set["cases"]), **results}
        print(f"{case_set['title']} ({len(case_set['cases'])} câu): "
              + " | ".join(f"{'có' if m == 'withGlossary' else 'không'} bảng tra {results[m]['correct']}/{results[m]['positions']}" for m in MODES))
        print(f"   {case_set['note']}")
    config.RESEARCH_EVAL_RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.RESEARCH_EVAL_RESULT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"Đã ghi {config.RESEARCH_EVAL_RESULT_PATH}")


if __name__ == "__main__":
    main()
