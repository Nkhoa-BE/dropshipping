"""Lưu và nạp model A. Model là hồi quy tuyến tính (Ridge) nên chỉ cần 384 hệ số và một số hạng chặn: ghi thành JSON
(đọc được bằng mắt, commit được, không cần pickle hay scikit-learn lúc dịch vụ chạy)."""
import json
import math

import numpy as np

from src import config


class DemandModelError(ValueError):
    """File model thiếu, hỏng, hoặc không khớp với model embedding đang dùng."""


def save_linear_model(path, coef, intercept, embedding_model, **info):
    """Ghi model; info (số sản phẩm train, ngày train, alpha, số đo...) chỉ để tra cứu, không dùng khi dự đoán."""
    path.parent.mkdir(parents=True, exist_ok=True)
    data = {config.DEMAND_MODEL_TYPE_FIELD: config.DEMAND_MODEL_TYPE,
            config.DEMAND_MODEL_EMBEDDING_FIELD: embedding_model,
            config.DEMAND_MODEL_INTERCEPT_FIELD: float(intercept),
            **info,
            config.DEMAND_MODEL_COEF_FIELD: [float(c) for c in coef]}
    path.write_text(json.dumps(data, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")


def load_linear_model(path, embedding_model, dimension):
    """(hệ số, số hạng chặn). Từ chối file thiếu trường, hệ số không phải số hữu hạn, sai số chiều, hoặc train bằng
    model embedding khác: dùng nhầm sẽ cho điểm sai mà không báo lỗi."""
    if not path.exists():
        raise DemandModelError(f"không có file model {path}: chạy python export_demand_model.py")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise DemandModelError(f"{path.name} không phải JSON hợp lệ ({e})")
    missing = [f for f in config.DEMAND_MODEL_REQUIRED_FIELDS if f not in data]
    if missing:
        raise DemandModelError(f"{path.name} thiếu trường {missing}")
    if data[config.DEMAND_MODEL_TYPE_FIELD] != config.DEMAND_MODEL_TYPE:
        raise DemandModelError(f"{path.name}: loại model {data[config.DEMAND_MODEL_TYPE_FIELD]!r}, chỉ hỗ trợ {config.DEMAND_MODEL_TYPE!r}")
    if data[config.DEMAND_MODEL_EMBEDDING_FIELD] != embedding_model:
        raise DemandModelError(f"{path.name} train trên embedding {data[config.DEMAND_MODEL_EMBEDDING_FIELD]!r} "
                               f"nhưng dịch vụ đang dùng {embedding_model!r}: chạy lại python export_demand_model.py")
    coef, intercept = data[config.DEMAND_MODEL_COEF_FIELD], data[config.DEMAND_MODEL_INTERCEPT_FIELD]
    if not isinstance(coef, list) or len(coef) != dimension:
        raise DemandModelError(f"{path.name}: cần {dimension} hệ số, có {len(coef) if isinstance(coef, list) else coef!r}")
    numbers = coef + [intercept]
    if not all(isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x) for x in numbers):
        raise DemandModelError(f"{path.name}: hệ số hoặc số hạng chặn không phải số hữu hạn")
    return np.array(coef, dtype=float), float(intercept)
