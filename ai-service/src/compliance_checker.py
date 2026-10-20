from src import config
from src.compliance_matcher import find_matches, normalize


def _build_warning(rule, term, field, match):
    return {
        "ruleId": rule["id"],
        "level": term["level"],
        "origin": term["origin"],
        "field": field,
        "matched": match["matched"],
        "start": match["start"],
        "end": match["end"],
        "basis": rule["basis"],
        "explanation": rule["explanation"],
    }


def check_content(content, platform, rules):
    """content: dict có các trường như title, description.
    rules: kết quả load_rules(). Trả về danh sách cảnh báo (rỗng nghĩa là
    không tìm thấy gì, không có nghĩa là nội dung hợp lệ)."""
    if platform not in config.COMPLIANCE_PLATFORMS:
        raise ValueError(f"sàn '{platform}' không hợp lệ, chỉ nhận {config.COMPLIANCE_PLATFORMS}")

    warnings = []
    for rule in rules["rules"]:
        spec = rule["platforms"].get(platform)
        if spec is None:
            continue
        for field in spec["fields"]:
            text = normalize(content.get(field) or "")
            for term in rule["terms"]:
                for match in find_matches(text, term):
                    warnings.append(_build_warning(rule, term, field, match))
    return warnings
