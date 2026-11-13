from src import config
from src.compliance_checker import check_content
from src.content_compliance_check import seed_rules


class ProductProhibitedError(Exception):
    """Sản phẩm thuộc nhóm cấm đăng bán (ứng với HTTP 422 PRODUCT_PROHIBITED); rule_code là luật đã trúng."""

    def __init__(self, message, rule_code):
        super().__init__(message)
        self.rule_code = rule_code


def _blocking_rules():
    """Luật ERROR thuộc nhóm sản phẩm cấm (mã bắt đầu bằng một tiền tố trong config). Luật về cách viết
    như CONTACT-INFO hay TITLE-PROMO-WORD không chặn: người dùng sửa câu chữ được, còn sản phẩm cấm thì không."""
    error_level = config.COMPLIANCE_SEVERITIES[-1]      # SEVERITIES tăng dần
    return [r for r in seed_rules()
            if r["severity"] == error_level and r["ruleCode"].startswith(config.PRODUCT_GUARD_RULE_PREFIXES)]


def _as_compliance_request(product):
    """Đổi dữ liệu sản phẩm sang khuôn request của Compliance theo PRODUCT_GUARD_FIELD_MAP."""
    request = {"contentId": 0, "rules": _blocking_rules(),
               **{f: [] if f in config.COMPLIANCE_LIST_FIELDS else "" for f in config.COMPLIANCE_FIELDS}}
    for product_field, target in config.PRODUCT_GUARD_FIELD_MAP.items():
        text = product.get(product_field) or ""
        if target in config.COMPLIANCE_LIST_FIELDS:
            request[target] = request[target] + ([text] if text else [])
        else:
            request[target] = text
    return request


def ensure_product_allowed(product):
    """Kiểm tên, danh mục, mô tả của sản phẩm với các luật chặn; ném ProductProhibitedError nếu trúng.
    Dùng ở /content/generate (trước khi gọi Gemini) và /research/score (trước khi chấm điểm).
    Với Content: nếu để Gemini viết, bộ tự kiểm đầu ra buộc nó bỏ chữ cấm và nói tránh
    ("ma túy" -> "chất cấm bột màu trắng"), khiến nội dung lọt qua Compliance vì không còn từ khóa nguyên văn."""
    hits = check_content(_as_compliance_request(product))["warningDetails"]
    if hits:
        first = hits[0]
        product_field = {t: f for f, t in config.PRODUCT_GUARD_FIELD_MAP.items()}[first["field"]]
        raise ProductProhibitedError(
            f'Sản phẩm thuộc nhóm cấm đăng bán: cụm "{first["matched"]}" xuất hiện trong '
            f'{config.PRODUCT_GUARD_FIELD_LABELS[product_field]}.', first["ruleCode"])
