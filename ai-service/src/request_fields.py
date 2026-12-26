import math

from src import config
from src.text_cleaner import strip_html


def read_text(request, key, required, error_cls):
    """Đọc một trường văn bản của request: bỏ thẻ HTML, cắt khoảng trắng thừa.
    Trường thiếu hoặc null trả về chuỗi rỗng, trừ khi required."""
    value = request.get(key)
    if value is None:
        if required:
            raise error_cls(f"thiếu {key}")
        return ""
    if not isinstance(value, str):
        raise error_cls(f"{key} phải là chuỗi")
    if len(value) > config.API_MAX_TEXT_LENGTH:
        raise error_cls(f"{key} dài {len(value)} > {config.API_MAX_TEXT_LENGTH} ký tự")
    value = strip_html(value).strip()
    if required and not value:
        raise error_cls(f"{key} không được rỗng")
    return value


def read_number(request, key, required, error_cls):
    """Đọc một trường số hữu hạn (bool không được tính là số). Thiếu hoặc null trả về None, trừ khi required."""
    value = request.get(key)
    if value is None:
        if required:
            raise error_cls(f"thiếu {key}")
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise error_cls(f"{key} phải là số hữu hạn")
    return value
