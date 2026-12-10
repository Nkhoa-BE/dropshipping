import unicodedata

from src import config
from src.vietnamese_text import has_vietnamese_marks


def _normalize(text: str) -> str:
    return text.lower().replace(" ", "").lstrip("#")


def _comparable(text: str) -> str:
    """Chữ thường, dạng NFC: để so chữ tiếng Việt gõ dựng sẵn và gõ tổ hợp là như nhau."""
    return unicodedata.normalize("NFC", text).lower()


def validate_content(content: dict, source: str = ""):
    """Trả về (errors, warnings), cả hai là danh sách chuỗi. source: dữ liệu sản phẩm đầu vào, để cho phép các cụm trong
    CONTENT_SOURCE_ALLOWED_PHRASES khi dữ liệu đã có sẵn; không truyền thì mọi cụm cấm đều bị cấm."""
    errors, warnings = [], []
    limits = config.CONTENT_LIMITS[config.CONTENT_PLATFORM]
    title = content["title"]
    desc = content["description"]

    if len(title) > limits["title_max"]:
        errors.append(f"title dài {len(title)} > {limits['title_max']}")
    if len(desc) > limits["description_max"]:
        errors.append(f"description dài {len(desc)} > {limits['description_max']}")
    if len(desc) < limits["description_min"]:
        warnings.append(f"description ngắn {len(desc)} < {limits['description_min']}")

    for name, limit in (("title", config.CONTENT_CONTRACT_TITLE_MAX), ("description", config.CONTENT_CONTRACT_DESCRIPTION_MAX)):
        if not content[name].strip():
            errors.append(f"{name} rỗng")
        elif len(content[name]) > limit:
            errors.append(f"{name} dài {len(content[name])} > {limit} (giới hạn của Backend)")
        elif not has_vietnamese_marks(content[name]):
            errors.append(f"{name} không có dấu tiếng Việt")

    for name in ("keywords", "hashtags"):
        items = content[name]
        if len(items) > config.CONTENT_CONTRACT_LIST_MAX:
            errors.append(f"{name} có {len(items)} phần tử > {config.CONTENT_CONTRACT_LIST_MAX} (giới hạn của Backend)")
        for item in items:
            if not item.strip():
                errors.append(f"{name} có phần tử rỗng")
            elif len(item) > config.CONTENT_CONTRACT_ITEM_MAX:
                errors.append(f"{name} có phần tử dài {len(item)} > {config.CONTENT_CONTRACT_ITEM_MAX} ký tự: {item[:30]}...")
            elif item != item.strip():
                errors.append(f"{name} có phần tử thừa khoảng trắng hai đầu: {item!r}")

    text = _comparable(" ".join([title, desc] + content["keywords"]))
    source = _comparable(source)
    for phrase in config.CONTENT_BANNED_PHRASES:
        allowed = phrase in config.CONTENT_SOURCE_ALLOWED_PHRASES and phrase in source
        if phrase in text and not allowed:
            errors.append(f"chứa cụm bị cấm: {phrase}")

    for item in content["keywords"] + content["hashtags"]:
        if "," in item:
            errors.append(f"từ khóa/hashtag chứa dấu phẩy (Backend lưu phân cách bằng dấu phẩy): {item}")

    if title.isupper():
        errors.append("title viết hoa toàn bộ")
    if "&" in desc:
        errors.append("description chứa ký tự &")

    keyword_forms = {_normalize(k) for k in content["keywords"]}
    for tag in content["hashtags"]:
        if not tag.startswith("#") or " " in tag:
            errors.append(f"hashtag sai định dạng: {tag}")
        elif _normalize(tag) not in keyword_forms:
            errors.append(f"hashtag không khớp từ khóa nào: {tag}")

    for name, (lo, hi) in {
        "keywords": config.CONTENT_KEYWORDS_RANGE,
        "hashtags": config.CONTENT_HASHTAGS_RANGE,
    }.items():
        n = len(content[name])
        if not lo <= n <= hi:
            warnings.append(f"{name} có {n}, ngoài khoảng {lo}-{hi}")

    return errors, warnings