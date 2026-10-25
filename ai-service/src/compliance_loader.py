import yaml
import regex

from src import config


class ComplianceConfigError(Exception):
    """File luật compliance sai cấu trúc; message liệt kê mọi lỗi tìm được."""


def _raise_if_errors(name, errors):
    if errors:
        detail = "\n".join(f"  - {e}" for e in errors)
        raise ComplianceConfigError(f"{name} có {len(errors)} lỗi:\n{detail}")


def _missing_keys(item, required):
    return [k for k in required if k not in item]


def _check_term(where, index, term):
    label = f"{where}.terms[{index}]"
    if not isinstance(term, dict):
        return [f"{label}: phải là mapping"]

    errors = []
    text = term.get("text")
    if not isinstance(text, str) or not text.strip():
        errors.append(f"{label}: 'text' phải là chuỗi không rỗng (nhớ đặt trong nháy)")

    for key, valid in (("level", config.COMPLIANCE_LEVELS),
                       ("origin", config.COMPLIANCE_ORIGINS)):
        if term.get(key) not in valid:
            errors.append(f"{label}: '{key}' phải thuộc {valid}, đang là {term.get(key)!r}")

    kind = term.get("kind", config.COMPLIANCE_DEFAULT_KIND)
    if kind not in config.COMPLIANCE_TERM_KINDS:
        errors.append(f"{label}: 'kind' phải thuộc {config.COMPLIANCE_TERM_KINDS}, đang là {kind!r}")
    elif kind == config.COMPLIANCE_KIND_REGEX and isinstance(text, str):
        if len(text) > config.COMPLIANCE_REGEX_MAX_LENGTH:
            errors.append(f"{label}: regex dài {len(text)} > {config.COMPLIANCE_REGEX_MAX_LENGTH} ký tự")
        try:
            regex.compile(text)
        except regex.error as e:
            errors.append(f"{label}: regex không hợp lệ ({e})")
    return errors


def _check_exceptions(where, exceptions):
    """Ngoại lệ là danh sách cụm từ; đoạn khớp nằm trọn trong một cụm ngoại lệ thì bị bỏ qua."""
    if not isinstance(exceptions, list):
        return [f"{where}: 'exceptions' phải là danh sách chuỗi"]
    errors, seen = [], set()
    for i, item in enumerate(exceptions):
        if not isinstance(item, str) or not item.strip():
            errors.append(f"{where}.exceptions[{i}]: phải là chuỗi không rỗng (nhớ đặt trong nháy)")
            continue
        key = item.strip().lower()
        if key in seen:
            errors.append(f"{where}.exceptions[{i}]: trùng ngoại lệ {item!r}")
        seen.add(key)
    return errors


def _load_wordlist_file(path):
    """Đọc một file wordlist, trả về {"terms": [...], "exceptions": [...]}."""
    if not path.is_file():
        raise ComplianceConfigError(f"không tìm thấy wordlist: {path.name}")

    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ComplianceConfigError(f"{path.name}: file phải là mapping có khóa 'terms'")
    terms = data.get("terms")
    if not isinstance(terms, list) or not terms:
        raise ComplianceConfigError(f"{path.name}: 'terms' phải là danh sách không rỗng")

    errors, seen = [], set()
    for key in data:
        if key not in config.COMPLIANCE_WORDLIST_KEYS:
            errors.append(f"{path.name}: khóa lạ {key!r} (chỉ nhận {config.COMPLIANCE_WORDLIST_KEYS})")
    exceptions = data.get("exceptions", [])
    errors += _check_exceptions(path.name, exceptions)
    for i, term in enumerate(terms):
        term_errors = _check_term(path.name, i, term)
        errors += term_errors
        if term_errors:
            continue
        key = (term["text"], term.get("kind", config.COMPLIANCE_DEFAULT_KIND))
        if key in seen:
            errors.append(f"{path.name}.terms[{i}]: trùng mẫu {key}")
        seen.add(key)
    _raise_if_errors(path.name, errors)

    return {
        "terms": [{**t, "kind": t.get("kind", config.COMPLIANCE_DEFAULT_KIND)} for t in terms],
        "exceptions": [x.strip() for x in exceptions],
    }


def _load_wordlist(path):
    """Chỉ lấy danh sách mẫu (giữ cho các nơi đã dùng hàm này)."""
    return _load_wordlist_file(path)["terms"]


def _check_sources(sources):
    if not isinstance(sources, dict) or not sources:
        return ["'sources' phải là một mapping không rỗng"]
    errors = []
    for name, src in sources.items():
        if not isinstance(src, dict):
            errors.append(f"sources.{name}: phải là mapping")
            continue
        for key in _missing_keys(src, config.COMPLIANCE_SOURCE_REQUIRED_KEYS):
            errors.append(f"sources.{name}: thiếu '{key}'")
    return errors


def _check_platforms(rule_id, platforms):
    if not isinstance(platforms, dict) or not platforms:
        return [f"{rule_id}: 'platforms' phải là mapping không rỗng"]
    errors = []
    for platform, spec in platforms.items():
        if platform not in config.COMPLIANCE_PLATFORMS:
            errors.append(f"{rule_id}: sàn '{platform}' không hợp lệ "
                          f"(chỉ nhận {config.COMPLIANCE_PLATFORMS})")
            continue
        fields = spec.get("fields") if isinstance(spec, dict) else None
        if not isinstance(fields, list) or not fields:
            errors.append(f"{rule_id}.{platform}: 'fields' phải là danh sách không rỗng")
            continue
        for field in fields:
            if field not in config.COMPLIANCE_FIELDS:
                errors.append(f"{rule_id}.{platform}: trường '{field}' không hợp lệ "
                              f"(chỉ nhận {config.COMPLIANCE_FIELDS})")
    return errors


def _check_basis(rule_id, basis, source_names):
    if not isinstance(basis, list) or not basis:
        return [f"{rule_id}: 'basis' phải là danh sách không rỗng"]
    errors = []
    for i, item in enumerate(basis):
        if not isinstance(item, dict):
            errors.append(f"{rule_id}.basis[{i}]: phải là mapping")
            continue
        for key in _missing_keys(item, config.COMPLIANCE_BASIS_REQUIRED_KEYS):
            errors.append(f"{rule_id}.basis[{i}]: thiếu '{key}'")
        source = item.get("source")
        if source is not None and source not in source_names:
            errors.append(f"{rule_id}.basis[{i}]: nguồn '{source}' không có trong 'sources'")
        platform = item.get("platform")
        if platform is not None and platform not in config.COMPLIANCE_PLATFORMS:
            errors.append(f"{rule_id}.basis[{i}]: sàn '{platform}' không hợp lệ "
                          f"(chỉ nhận {config.COMPLIANCE_PLATFORMS})")
    return errors


def _check_rule(index, rule, source_names):
    if not isinstance(rule, dict):
        return [f"rules[{index}]: phải là mapping"]
    rule_id = rule.get("id") or f"rules[{index}]"
    errors = [f"{rule_id}: thiếu '{k}'"
              for k in _missing_keys(rule, config.COMPLIANCE_RULE_REQUIRED_KEYS)]
    if "platforms" in rule:
        errors += _check_platforms(rule_id, rule["platforms"])
    if "basis" in rule:
        errors += _check_basis(rule_id, rule["basis"], source_names)
    return errors


def validate_rules(data):
    """Trả về danh sách lỗi cấu trúc (rỗng nghĩa là hợp lệ)."""
    if not isinstance(data, dict):
        return ["file luật phải là một mapping có 'sources' và 'rules'"]
    errors = _check_sources(data.get("sources"))
    rules = data.get("rules")
    if not isinstance(rules, list) or not rules:
        return errors + ["'rules' phải là danh sách không rỗng"]

    source_names = set(data["sources"]) if isinstance(data.get("sources"), dict) else set()
    seen = set()
    for i, rule in enumerate(rules):
        errors += _check_rule(i, rule, source_names)
        rule_id = rule.get("id") if isinstance(rule, dict) else None
        if rule_id is None:
            continue
        if rule_id in seen:
            errors.append(f"{rule_id}: mã luật bị trùng")
        seen.add(rule_id)
    return errors


def load_rules(path=config.COMPLIANCE_RULES_PATH,
               wordlist_dir=config.COMPLIANCE_WORDLIST_DIR):
    """Trả về dict có 'sources' và 'rules'; mỗi luật được gắn thêm 'terms' và 'exceptions',
    và mỗi căn cứ trong 'basis' được gắn thêm 'title' (tên đầy đủ của nguồn)."""
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    _raise_if_errors(path.name, validate_rules(data))
    sources = data["sources"]
    rules = [{**rule, **_load_wordlist_file(wordlist_dir / rule["wordlist"]),
              "basis": [{**b, "title": sources[b["source"]]["title"]} for b in rule["basis"]]}
             for rule in data["rules"]]
    return {**data, "rules": rules}
