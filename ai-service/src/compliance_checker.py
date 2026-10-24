import re

import regex

from src import config
from src.compliance_matcher import find_matches_original, normalize_with_map

_RULE_CODE = re.compile(config.COMPLIANCE_RULE_CODE_PATTERN)
_KIND_BY_RULE_TYPE = {t: k for k, t in config.COMPLIANCE_RULE_TYPE_BY_KIND.items()}


class ComplianceInputError(Exception):
    """Request hoặc quy tắc không hợp lệ (ứng với HTTP 422).
    rule_code: mã quy tắc gây lỗi, None nếu lỗi không thuộc quy tắc nào."""

    def __init__(self, message, rule_code=None):
        super().__init__(message)
        self.rule_code = rule_code


def _is_text_list(value):
    return isinstance(value, list) and all(isinstance(x, str) and x.strip() for x in value)


def prepare_rule(raw):
    """Kiểm tra một quy tắc theo Contract V2.2 và trả về dạng đã chuẩn bị để so khớp."""
    if not isinstance(raw, dict):
        raise ComplianceInputError("mỗi quy tắc phải là một đối tượng")

    code = raw.get("ruleCode")
    if not isinstance(code, str) or not _RULE_CODE.match(code):
        raise ComplianceInputError(
            f"ruleCode không hợp lệ (cần khớp {config.COMPLIANCE_RULE_CODE_PATTERN}): {code!r}",
            code if isinstance(code, str) else None,
        )

    def fail(message):
        raise ComplianceInputError(message, code)

    rule_type = raw.get("ruleType")
    if rule_type not in config.COMPLIANCE_RULE_TYPES:
        fail(f"ruleType phải thuộc {config.COMPLIANCE_RULE_TYPES}, đang là {rule_type!r}")

    kind = _KIND_BY_RULE_TYPE[rule_type]
    keywords = raw.get("keywords")
    if not _is_text_list(keywords) or not keywords:
        fail("keywords phải là danh sách chuỗi không rỗng")
    if kind == config.COMPLIANCE_KIND_REGEX:
        for pattern in keywords:
            if len(pattern) > config.COMPLIANCE_REGEX_MAX_LENGTH:
                fail(f"mẫu regex dài {len(pattern)} > {config.COMPLIANCE_REGEX_MAX_LENGTH} ký tự")
            try:
                regex.compile(pattern)
            except regex.error as e:
                fail(f"regex không biên dịch được ({e}): {pattern!r}")

    severity = raw.get("severity")
    if severity not in config.COMPLIANCE_SEVERITIES:
        fail(f"severity phải thuộc {config.COMPLIANCE_SEVERITIES}, đang là {severity!r}")

    message = raw.get("message")
    if not isinstance(message, str) or not message.strip():
        fail("message phải là chuỗi không rỗng")

    fields = raw.get("fields")
    if fields is None:
        fields = config.COMPLIANCE_FIELDS
    elif (not isinstance(fields, list) or not fields
          or any(f not in config.COMPLIANCE_FIELDS for f in fields)):
        fail(f"fields phải là null hoặc danh sách con của {config.COMPLIANCE_FIELDS}")

    exceptions = raw.get("exceptions")
    if exceptions is None:
        exceptions = []
    elif not _is_text_list(exceptions):
        fail("exceptions phải là null hoặc danh sách chuỗi không rỗng")

    return {
        "ruleCode": code,
        "severity": severity,
        "message": message,
        "fields": tuple(fields),
        "terms": [{"text": k, "kind": kind} for k in keywords],
        "exceptions": [{"text": x, "kind": config.COMPLIANCE_KIND_PHRASE} for x in exceptions],
    }


def _request_items(request):
    """Duyệt các đoạn văn bản cần kiểm: (field, itemIndex, text). itemIndex là None
    với title/description và là chỉ số phần tử với keywords/hashtags."""
    for field in config.COMPLIANCE_FIELDS:
        value = request.get(field)
        if value is None:
            continue
        if field in config.COMPLIANCE_LIST_FIELDS:
            if not isinstance(value, list):
                raise ComplianceInputError(f"{field} phải là danh sách chuỗi")
            pairs = list(enumerate(value))
        else:
            pairs = [(None, value)]
        for index, text in pairs:
            if not isinstance(text, str):
                raise ComplianceInputError(f"{field} chứa giá trị không phải chuỗi")
            if len(text) > config.COMPLIANCE_MAX_TEXT_LENGTH:
                raise ComplianceInputError(
                    f"{field} dài {len(text)} > {config.COMPLIANCE_MAX_TEXT_LENGTH} ký tự")
            yield field, index, text


def check_content(request):
    """Nhận request của POST /compliance/check (Contract V2.2) và trả về response.
    Ném ComplianceInputError khi request hoặc quy tắc không hợp lệ."""
    if "contentId" not in request:
        raise ComplianceInputError("thiếu contentId")
    if not isinstance(request.get("rules"), list):
        raise ComplianceInputError("thiếu rules (danh sách quy tắc, có thể rỗng)")

    rules = [prepare_rule(r) for r in request["rules"]]
    items = list(_request_items(request))
    prepared = {(field, index): normalize_with_map(text) for field, index, text in items}
    severity_rank = {s: i for i, s in enumerate(config.COMPLIANCE_SEVERITIES)}

    findings, top = {}, -1
    for rule in rules:
        for field, index, text in items:
            if field not in rule["fields"]:
                continue
            for term in rule["terms"]:
                try:
                    matches = find_matches_original(
                        text, term, prepared[(field, index)], rule["exceptions"],
                        timeout=config.COMPLIANCE_REGEX_TIMEOUT_SECONDS)
                except TimeoutError:
                    raise ComplianceInputError(
                        f"mẫu regex chạy quá {config.COMPLIANCE_REGEX_TIMEOUT_SECONDS}s: {term['text']!r}",
                        rule["ruleCode"])
                for m in matches:
                    key = (field, index, rule["ruleCode"], m["start"], m["end"])
                    findings[key] = {
                        "field": field, "itemIndex": index, "message": rule["message"],
                        "ruleCode": rule["ruleCode"], "source": config.COMPLIANCE_SOURCE_RULE,
                        "matched": m["matched"], "start": m["start"], "end": m["end"],
                    }
                    top = max(top, severity_rank[rule["severity"]])

    field_order = {f: i for i, f in enumerate(config.COMPLIANCE_FIELDS)}
    details = sorted(
        findings.values(),
        key=lambda w: (field_order[w["field"]], -1 if w["itemIndex"] is None else w["itemIndex"],
                       w["start"], w["ruleCode"]))
    return {
        "contentId": request["contentId"],
        "status": config.COMPLIANCE_SEVERITIES[top] if top >= 0 else config.COMPLIANCE_STATUS_SAFE,
        "warningDetails": details,
    }
