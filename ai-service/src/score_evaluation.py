"""Công cụ đo công thức điểm Research: thành phần P, D, 1-C của từng sản phẩm tham chiếu và so hai cách xếp hạng.
Dùng bởi evaluate_weights.py (độ nhạy trọng số) và các script đánh giá bởi người."""
import math

import numpy as np
from scipy.stats import spearmanr

from src import config

# Thứ tự cột của ma trận thành phần; cột cạnh tranh là 1 - C (càng cao càng ít cạnh tranh) để mọi cột "càng cao càng tốt".
COMPONENT_ORDER = (config.COMPONENT_PROFIT, config.COMPONENT_DEMAND, config.COMPONENT_COMPETITION)


def reference_request(product):
    """Request chấm một sản phẩm tham chiếu giống hệt cách xuất Kho: giá gợi ý CJ làm giá bán, giá vốn theo
    CATALOG_SCORE_USES_SOURCE_COST, và referenceId để loại chính sản phẩm đó khỏi tập so sánh."""
    return {
        "productId": 0,
        "name": product[config.NAME_FIELD],
        "description": product[config.CLEAN_DESCRIPTION_KEY],
        "price": float(product[config.AVG_SUGGESTED_KEY]),
        "cost": float(product[config.AVG_COST_KEY]) if config.CATALOG_SCORE_USES_SOURCE_COST else None,
        "referenceId": str(product[config.PRODUCT_ID_FIELD]),
    }


def component_matrix(scorer, products):
    """Ma trận n x 3 theo COMPONENT_ORDER, mỗi giá trị 0..1, tính bằng chính ResearchScorer.components."""
    rows = []
    for product in products:
        parts = scorer.components(reference_request(product))
        rows.append([parts["profit"], parts["demand"], 1 - parts["competition"]])
    return np.array(rows, dtype=float)


def weighted(matrix, weights):
    """Điểm tổng (thang 0..1 khi tổng trọng số bằng 1) của mỗi dòng với bộ trọng số {tên thành phần: trọng số}."""
    return matrix @ np.array([weights[name] for name in COMPONENT_ORDER], dtype=float)


def spearman(a, b):
    """(hệ số Spearman, p-value). Một trong hai dãy là hằng số thì không xác định: trả (None, None)."""
    if np.ptp(a) == 0 or np.ptp(b) == 0:
        return None, None
    rho, p_value = spearmanr(a, b)
    return float(rho), float(p_value)


def top_overlap(a, b, n):
    """Số phần tử chung giữa top n của hai cách xếp hạng (xếp giảm dần, hòa thì giữ thứ tự ban đầu)."""
    top_a = set(np.argsort(-np.asarray(a), kind="stable")[:n].tolist())
    top_b = set(np.argsort(-np.asarray(b), kind="stable")[:n].tolist())
    return len(top_a & top_b)


def _round(value):
    return None if value is None or (isinstance(value, float) and math.isnan(value)) else round(value, config.EVAL_DECIMALS)


def describe_components(matrix):
    """Phạm vi và độ phân tán của từng thành phần, cùng tương quan giữa D và 1-C (cùng dựa trên 5 sản phẩm giống nhất)."""
    stats = {name: {"min": _round(float(col.min())), "max": _round(float(col.max())), "std": _round(float(col.std()))}
             for name, col in zip(COMPONENT_ORDER, matrix.T)}
    rho, _ = spearman(matrix[:, 1], matrix[:, 2])
    return {"components": stats, "spearmanDemandVsLowCompetition": _round(rho)}


def sensitivity(matrix, base_weights, scenarios, top_n):
    """So thứ hạng theo base_weights với thứ hạng theo từng bộ trọng số khác: Spearman trên cả tập và số trùng top N."""
    base = weighted(matrix, base_weights)
    top_n = min(top_n, len(base))
    results = []
    for scenario in scenarios:
        alt = weighted(matrix, scenario["weights"])
        rho, _ = spearman(base, alt)
        results.append({"name": scenario["name"], "weights": scenario["weights"], "spearman": _round(rho),
                        "topOverlap": top_overlap(base, alt, top_n), "topN": top_n})
    return results
