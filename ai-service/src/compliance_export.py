from src import config


def _legal_reference(rule):
    return "; ".join(f"{b['source']} {b['clause']}" for b in rule["basis"])


def to_contract_rules(rule, platform=config.COMPLIANCE_DEFAULT_PLATFORM):
    """Chuyển một luật đã nạp từ YAML (load_rules) thành các quy tắc theo định dạng
    POST /api/admin/compliance-rules của Contract V2.2.

    Contract gắn một ruleType và một severity cho mỗi quy tắc, trong khi YAML đặt mức
    độ riêng cho từng mẫu, nên luật được tách theo (loại mẫu, mức độ). Trả về [] nếu
    luật không áp dụng cho sàn đã chọn."""
    spec = rule["platforms"].get(platform)
    if spec is None:
        return []

    groups = {}
    for term in rule["terms"]:
        groups.setdefault((term["kind"], term["level"]), []).append(term["text"])

    levels_per_kind = {}
    for kind, level in groups:
        levels_per_kind.setdefault(kind, set()).add(level)

    out = []
    for (kind, level), keywords in groups.items():
        rule_type = config.COMPLIANCE_RULE_TYPE_BY_KIND[kind]
        sep = config.COMPLIANCE_RULE_CODE_SEPARATOR
        code = sep.join([rule["id"], rule_type])
        if len(levels_per_kind[kind]) > 1:
            code += sep + config.COMPLIANCE_SEVERITY_BY_LEVEL[level]
        severity = config.COMPLIANCE_SEVERITY_BY_LEVEL[level]
        out.append({
            "ruleCode": code,
            "name": f"{rule['id']} ({rule_type.lower()}, {level})",
            "ruleType": rule_type,
            "keywords": keywords,
            "severity": severity,
            "message": rule["explanation"],
            "fields": list(spec["fields"]),
            "exceptions": list(rule.get("exceptions", [])),
            "legalReference": _legal_reference(rule),
        })
    return out
