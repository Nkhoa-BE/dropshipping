"""Chọn sản phẩm CJ cho bộ tham chiếu từ các danh mục đã chọn (dùng bởi fetch_cj_products.py).
Không gọi mạng trực tiếp: hàm lấy danh sách và lấy chi tiết được truyền vào, nên thử được bằng dữ liệu giả."""
import requests

from src import config
from src.demand_signal import demand_problems
from src.main import build_product_record
from src.product_guard import ProductProhibitedError, ensure_product_allowed


def reject_reason(record):
    """Lý do bỏ một sản phẩm đã lấy chi tiết; None nếu giữ được."""
    if record.get(config.PRODUCT_TYPE_FIELD) in config.EXCLUDED_PRODUCT_TYPES:
        return f"{config.PRODUCT_TYPE_FIELD} = {record.get(config.PRODUCT_TYPE_FIELD)}"
    if not (record.get(config.NAME_FIELD) or "").strip():
        return "thiếu tên"
    problems = demand_problems([record])          # D cần listedNum, createrTime, fetchedAt hợp lệ
    if problems:
        return problems[0].split(": ", 1)[1]
    try:
        ensure_product_allowed(record)
    except ProductProhibitedError as e:
        return f"sản phẩm cấm ({e.rule_code})"
    return None


def collect(categories, existing_pids, fetch_list, fetch_detail, per_category, fetched_at, pause=lambda: None,
            excluded=None):
    """Duyệt từng danh mục theo thứ tự CJ trả về, giữ tối đa per_category sản phẩm hợp lệ.
    fetched_at (chuỗi ISO 8601) được ghi vào từng sản phẩm: D cần biết sản phẩm bao nhiêu tháng tuổi lúc lấy dữ liệu.
    excluded ({pid: lý do}) là các mã loại bằng tay: bỏ qua luôn, không gọi chi tiết.
    Trả về (records, log): log ghi mọi ứng viên đã xét và lý do bỏ, để tái lập và đưa vào báo cáo."""
    seen = {str(p) for p in existing_pids}
    excluded = {str(k): v for k, v in (excluded or {}).items()}
    records, log = [], []
    for category in categories:
        entry = {**category, "candidates": 0, "kept": [], "skipped": []}
        log.append(entry)
        try:
            candidates = fetch_list(category["categoryId"])
        except (requests.RequestException, RuntimeError) as e:
            entry["error"] = str(e)
            continue
        finally:
            pause()
        entry["candidates"] = len(candidates)
        for item in candidates:
            if len(entry["kept"]) >= per_category:
                break
            pid = str(item.get(config.CJ_LIST_PRODUCT_ID_FIELD) or "")
            if not pid or pid in seen:
                entry["skipped"].append({config.PRODUCT_ID_FIELD: pid, "reason": "trùng hoặc thiếu mã"})
                continue
            if pid in excluded:
                entry["skipped"].append({config.PRODUCT_ID_FIELD: pid, "reason": f"loại bằng tay: {excluded[pid]}"})
                continue
            seen.add(pid)
            try:
                record = {**build_product_record(fetch_detail(pid)), config.FETCHED_AT_FIELD: fetched_at}
            except (requests.RequestException, RuntimeError) as e:
                entry["skipped"].append({config.PRODUCT_ID_FIELD: pid, "reason": f"lỗi API: {e}"})
                continue
            finally:
                pause()
            reason = reject_reason(record)
            if reason:
                entry["skipped"].append({config.PRODUCT_ID_FIELD: pid, "reason": reason})
                continue
            records.append(record)
            entry["kept"].append(pid)
    return records, log


def shortages(log, per_category):
    """Các danh mục giữ được ít hơn per_category sản phẩm."""
    return [(e["path"], len(e["kept"])) for e in log if len(e["kept"]) < per_category]
