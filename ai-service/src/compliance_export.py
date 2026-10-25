from src import config
from src.compliance_checker import ComplianceInputError, prepare_rule
from src.compliance_loader import ComplianceConfigError


def _legal_reference(rule, platform):
    """Câu căn cứ đọc được, ví dụ "Shopee: Quy định về đăng bán sản phẩm, mục C.2.g".
    Căn cứ có khóa 'platform' chỉ được ghi cho đúng sàn đó."""
    parts = [f"{b['title']}, {b['clause']}" for b in rule["basis"]
             if b.get("platform") in (None, platform)]
    text = config.COMPLIANCE_LEGAL_REFERENCE_SEPARATOR.join(parts)
    if len(text) > config.COMPLIANCE_LEGAL_REFERENCE_MAX_LENGTH:
        raise ComplianceConfigError(
            f"{rule['id']}: legalReference dài {len(text)} > "
            f"{config.COMPLIANCE_LEGAL_REFERENCE_MAX_LENGTH} ký tự")
    return text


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
            "legalReference": _legal_reference(rule, platform),
        })
    return out


def build_seed(data, platform=config.COMPLIANCE_DEFAULT_PLATFORM):
    """Gom mọi luật đã nạp (load_rules) thành danh sách quy tắc để Backend nạp vào MySQL.
    Mỗi quy tắc phải qua đúng bộ kiểm tra mà AI Service dùng khi nhận request, và mã
    quy tắc không được trùng (Backend trả 409 nếu trùng)."""
    seed = [c for rule in data["rules"] for c in to_contract_rules(rule, platform)]
    codes = [c["ruleCode"] for c in seed]
    duplicated = sorted({c for c in codes if codes.count(c) > 1})
    if duplicated:
        raise ComplianceConfigError(f"ruleCode bị trùng: {duplicated}")
    for rule in seed:
        try:
            prepare_rule(rule)
        except ComplianceInputError as e:
            raise ComplianceConfigError(f"{rule['ruleCode']}: {e}") from e
    return seed
