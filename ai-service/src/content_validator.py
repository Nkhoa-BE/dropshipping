from src import config


def _normalize(text: str) -> str:
    return text.lower().replace(" ", "").lstrip("#")


def validate_content(content: dict):
    """Trả về (errors, warnings), cả hai là danh sách chuỗi."""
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

    for name in ("title", "description"):
        if not any(c in config.CONTENT_DIACRITIC_CHARS for c in content[name].lower()):
            errors.append(f"{name} không có dấu tiếng Việt")

    text = " ".join([title, desc] + content["keywords"]).lower()
    for phrase in config.CONTENT_BANNED_PHRASES:
        if phrase in text:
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