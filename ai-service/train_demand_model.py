"""Train và so sánh model A (đoán tốc độ niêm yết) với cách kNN đang dùng để chấm D. Không đổi điểm của dịch vụ.
Chạy: python train_demand_model.py      (không gọi mạng; lần đầu khoảng 1-2 phút vì phải tạo embedding cho dữ liệu train)

Dữ liệu: data/processed/products_cj_train.json (fetch_training_products.py), nhãn = log(1 + listedNum/tháng) như demand_signal.py.
Kiểm tra chéo `DEMAND_MODEL_FOLDS` phần: mỗi sản phẩm làm đề thi đúng một lần, model không thấy nó lúc học.
Ngoài kNN trong phần học, còn đo kNN trên 140 sản phẩm tham chiếu (cấu hình đang chạy thật trong dịch vụ).
Kết quả in ra và ghi vào data/eval/results/demand_model_comparison.json."""
import json
from datetime import datetime

import numpy as np

from src import config
from src.data_loader import load_reference_products
from src.demand_model import (bootstrap_difference, cross_validate, knn_predict, mae, rank_correlation)
from src.demand_data import load_training_set
from src.demand_signal import demand_value
from src.embedder import load_embeddings


def describe(truth, predicted):
    rho = rank_correlation(truth, predicted)
    return {"mae": round(mae(truth, predicted), config.DEMAND_MODEL_DECIMALS),
            "spearman": None if rho is None else round(rho, config.DEMAND_MODEL_DECIMALS)}


STATISTICS = {"mae": mae, "spearman": rank_correlation}


def compare(truth, a, b, metrics):
    """Chênh lệch a − b ở MAE (âm = a tốt hơn) và Spearman (dương = a tốt hơn), kèm khoảng tin cậy."""
    out = {}
    for name in metrics:
        statistic = STATISTICS[name]
        result = bootstrap_difference(truth, a, b, statistic, config.DEMAND_BOOTSTRAP_ROUNDS, config.DEMAND_CI_LEVEL,
                                      config.DEMAND_MODEL_SEED)
        out[name] = None if result is None else {k: (round(v, config.DEMAND_MODEL_DECIMALS) if isinstance(v, float) else v)
                                                 for k, v in result.items()}
    return out


def main():
    try:
        products, vectors, truth = load_training_set()
    except ValueError as e:
        raise SystemExit(str(e))
    print(f"{len(products)} sản phẩm train; nhãn: trung bình {truth.mean():.3f}, độ lệch chuẩn {truth.std():.3f}")

    predictions, alphas = cross_validate(
        vectors, truth, config.DEMAND_MODEL_FOLDS, config.DEMAND_MODEL_SEED, config.RESEARCH_NEIGHBOR_COUNT,
        config.DEMAND_RIDGE_ALPHAS, config.DEMAND_RIDGE_INNER_FOLDS, config.DEMAND_MLP_HIDDEN, config.DEMAND_MLP_L2,
        config.DEMAND_MLP_MAX_ITER)

    reference = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
    ref_vectors, ref_pids = load_embeddings(config.EMBEDDINGS_PATH)
    if ref_pids != [str(p[config.PRODUCT_ID_FIELD]) for p in reference]:
        raise SystemExit("embeddings.npz lệch với bộ tham chiếu: chạy python -m src.build_embeddings")
    predictions["knn_reference"] = knn_predict(ref_vectors, [demand_value(p) for p in reference], vectors,
                                               config.RESEARCH_NEIGHBOR_COUNT)

    labels = {"mean": "đoán trung bình", "knn": "kNN trong phần học", "knn_reference": "kNN trên 140 sản phẩm tham chiếu (đang chạy)",
              "ridge": "Ridge", "mlp": "MLP nhỏ"}
    results = {name: describe(truth, predictions[name]) for name in labels}
    results["mean"]["spearman"] = None      # mỗi phần đoán một hằng số khác nhau: Spearman toàn bộ chỉ là hiện tượng ghép phần, không có nghĩa
    print(f"\n{'Cách đoán':<46}{'MAE (nhỏ là tốt)':>18}{'Spearman (lớn là tốt)':>24}")
    for name, label in labels.items():
        rho = results[name]["spearman"]
        print(f"{label:<46}{results[name]['mae']:>18.3f}{'không xác định' if rho is None else format(rho, '.3f'):>24}")

    both, mae_only = ("mae", "spearman"), ("mae",)      # so với "đoán trung bình" chỉ có MAE là có nghĩa
    pairs = {"ridge_vs_knn": ("ridge", "knn", both), "mlp_vs_knn": ("mlp", "knn", both),
             "ridge_vs_knn_reference": ("ridge", "knn_reference", both), "knn_vs_knn_reference": ("knn", "knn_reference", both),
             "ridge_vs_mean": ("ridge", "mean", mae_only), "knn_vs_mean": ("knn", "mean", mae_only)}
    comparisons = {key: compare(truth, predictions[a], predictions[b], metrics) for key, (a, b, metrics) in pairs.items()}
    print(f"\nChênh lệch (trái − phải), khoảng tin cậy {config.DEMAND_CI_LEVEL:.0%}. MAE âm hoặc Spearman dương = bên trái tốt hơn")
    for key, (a, b, metrics) in pairs.items():
        for metric in metrics:
            c = comparisons[key][metric]
            text = "không xác định" if c is None else (f"{c['difference']:+.3f} [{c['low']:+.3f}; {c['high']:+.3f}] "
                                                         + ("KHÁC BIỆT THẬT" if c["excludesZero"] else "chưa phân biệt được với ngẫu nhiên"))
            print(f"  {labels[a]} − {labels[b]} | {metric:<9}| {text}")

    # Đo riêng từng nhóm hàng: model A từng không có trang sức trong dữ liệu train, mà Kho toàn trang sức.
    is_jewelry = np.array([p[config.CATEGORY_NAME_FIELD].startswith(config.JEWELRY_ROOT_CATEGORY) for p in products])
    groups = {}
    print("\nTheo nhóm hàng (dự đoán chưa từng thấy), MAE / Spearman:")
    for group, mask in (("jewelry", is_jewelry), ("other", ~is_jewelry)):
        if mask.sum() < config.DEMAND_MIN_GROUP_SIZE:
            continue
        measured = {name: describe(truth[mask], predictions[name][mask]) for name in labels}
        measured["mean"]["spearman"] = None
        vs = {key: compare(truth[mask], predictions[a][mask], predictions[b][mask], both)
              for key, (a, b) in {"ridge_vs_knn": ("ridge", "knn"), "ridge_vs_knn_reference": ("ridge", "knn_reference")}.items()}
        groups[group] = {"count": int(mask.sum()), "results": measured, "comparisons": vs}
        print(f"  {'Trang sức' if group == 'jewelry' else 'Ngành khác'} ({int(mask.sum())} sản phẩm):")
        for name, label in labels.items():
            rho = measured[name]["spearman"]
            print(f"    {label:<46}{measured[name]['mae']:>7.3f} / {'-' if rho is None else format(rho, '.3f')}")
        for key, c in vs.items():
            for metric in both:
                r = c[metric]
                if r:
                    print(f"    {key} | {metric:<8}| {r['difference']:+.3f} [{r['low']:+.3f}; {r['high']:+.3f}] "
                          + ("KHÁC BIỆT THẬT" if r["excludesZero"] else "chưa phân biệt được với ngẫu nhiên"))

    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"), "products": len(products),
              "folds": config.DEMAND_MODEL_FOLDS, "seed": config.DEMAND_MODEL_SEED, "neighbors": config.RESEARCH_NEIGHBOR_COUNT,
              "labelMean": round(float(truth.mean()), config.DEMAND_MODEL_DECIMALS),
              "labelStd": round(float(truth.std()), config.DEMAND_MODEL_DECIMALS), "ridgeAlphasChosen": alphas,
              "mlp": {"hidden": list(config.DEMAND_MLP_HIDDEN), "l2": config.DEMAND_MLP_L2}, "results": results,
              "comparisons": comparisons, "groups": groups, "labels": labels}
    config.DEMAND_MODEL_RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.DEMAND_MODEL_RESULT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"\nĐã ghi {config.DEMAND_MODEL_RESULT_PATH}; Ridge chọn alpha ở từng phần: {alphas}")


if __name__ == "__main__":
    main()
