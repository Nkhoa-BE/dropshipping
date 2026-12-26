"""Đề xuất câu sửa cho các cảnh báo Compliance bằng Gemini, rồi kiểm lại câu sửa bằng chính bộ luật đó.

Cách làm: mỗi cảnh báo được quy về một "mục cần sửa" (cả tiêu đề, cả một từ khóa/hashtag, hoặc riêng câu chứa đoạn vi phạm trong
mô tả); các cảnh báo cùng một câu gộp chung. Mọi mục gửi Gemini trong một lần gọi (dùng chung bộ chia lô với dịch tên:
batch_translate.py). Câu sửa nào vẫn vi phạm, rỗng sai chỗ, dài bất thường hay mất dấu thì bị loại và gửi lại một vòng.
Mục có cảnh báo hàng cấm/hàng giả (COMPLIANCE_FIX_BLOCKED_RULE_PREFIXES) không được sửa: đổi chữ chỉ giúp lách kiểm duyệt.
Chạy ở endpoint riêng POST /compliance/suggest (chỉ gọi khi người dùng bấm "Gợi ý sửa"); /compliance/check không gọi Gemini."""
import logging
import re
import time

from pydantic import BaseModel, Field

from src import batch_translate, config
from src.compliance_checker import check_content
from src.content_generator import LLMUnavailableError, call_gemini, get_client
from src.vietnamese_text import has_vietnamese_marks

log = logging.getLogger("uvicorn.error")
_SENTENCE_END = re.compile(config.COMPLIANCE_FIX_SENTENCE_END_PATTERN)


class FixSuggestion(BaseModel):
    index: int = Field(description="Số thứ tự của mục được gửi, giữ nguyên như đầu vào.")
    fixed: str = Field(description="Câu đã sửa bằng tiếng Việt CÓ DẤU; chuỗi rỗng nếu nên xóa câu này.")


class FixBatch(BaseModel):
    items: list[FixSuggestion]


def item_text(request, field, index):
    return request[field] if index is None else request[field][index]


def sentence_bounds(text, start, end):
    """Vị trí (đầu, cuối) của câu chứa đoạn text[start:end], bỏ khoảng trắng hai đầu. Dấu hết câu nằm trong chính đoạn vi phạm
    (ví dụ "www.") không tính, để không cắt đôi đoạn đó."""
    left, right = 0, len(text)
    for m in _SENTENCE_END.finditer(text):
        if m.end() <= start:
            left = m.end()
        elif m.start() >= end:
            right = m.start() if m.group() == "\n" else m.end()
            break
    while left < right and text[left].isspace():
        left += 1
    while right > left and text[right - 1].isspace():
        right -= 1
    return left, right


def fix_targets(request, details):
    """Gộp các cảnh báo thành mục cần sửa: [{field, itemIndex, start, end, original, warnings}], theo thứ tự xuất hiện.
    Hai câu chồng lên nhau trong cùng một trường (cảnh báo vắt qua dấu chấm) được nối làm một."""
    field_order = {f: i for i, f in enumerate(config.COMPLIANCE_FIELDS)}
    spans = []
    for w in details:
        field, index = w["field"], w["itemIndex"]
        text = item_text(request, field, index)
        if field in config.COMPLIANCE_FIX_SENTENCE_FIELDS and w.get("start") is not None:
            start, end = sentence_bounds(text, w["start"], w["end"])
        else:
            start, end = 0, len(text)
        spans.append((field_order[field], -1 if index is None else index, start, end, w))

    targets = []
    for _, _, start, end, w in sorted(spans, key=lambda s: s[:4]):
        last = targets[-1] if targets else None
        if last and (last["field"], last["itemIndex"]) == (w["field"], w["itemIndex"]) and start < last["end"]:
            last["end"] = max(last["end"], end)
            last["warnings"].append(w)
            continue
        targets.append({"field": w["field"], "itemIndex": w["itemIndex"], "start": start, "end": end, "warnings": [w]})
    for t in targets:
        t["original"] = item_text(request, t["field"], t["itemIndex"])[t["start"]:t["end"]]
        # Từ khóa/hashtag: các phần tử khác trong cùng danh sách, để câu sửa không trùng chúng
        t["others"] = ([x for j, x in enumerate(request[t["field"]]) if j != t["itemIndex"]]
                       if t["field"] in config.COMPLIANCE_LIST_FIELDS else [])
    return targets


def is_blocked(target):
    """Mục có ít nhất một cảnh báo hàng cấm/hàng giả. Xét cả mục chứ không từng cảnh báo: sửa lỗi khác trong cùng câu cũng
    viết lại cả câu và có thể làm mất luôn chữ hàng cấm."""
    return any(w["ruleCode"].startswith(config.COMPLIANCE_FIX_BLOCKED_RULE_PREFIXES) for w in target["warnings"])


def build_fix_input(targets):
    """Danh sách đánh số từ 1 gửi Gemini: trường, câu gốc, các vi phạm (mỗi thông báo một dòng, kèm mọi đoạn bị bắt)."""
    blocks = []
    for i, t in enumerate(targets, start=1):
        lines = [f"{i}. Trường: {config.COMPLIANCE_FIX_FIELD_LABELS[t['field']]}", f"   Câu gốc: {t['original']}", "   Vi phạm:"]
        matched_by_message = {}
        for w in t["warnings"]:
            found = matched_by_message.setdefault(w["message"], [])
            if w.get("matched") and w["matched"] not in found:
                found.append(w["matched"])
        for message, found in matched_by_message.items():
            quoted = ", ".join(f'"{m}"' for m in found)
            lines.append(f"   - {message}" + (f" (đoạn bị bắt: {quoted})" if found else ""))
        if t["others"]:
            lines.append("   Đã có sẵn trong danh sách (không được trùng): " + ", ".join(f'"{x}"' for x in t["others"]))
        blocks.append("\n".join(lines))
    return "\n\n".join(blocks)


def remaining_warnings(field, text, rules):
    """Các cảnh báo còn lại khi kiểm câu sửa một mình, trong đúng trường của nó, bằng đúng bộ luật của request."""
    value = [text] if field in config.COMPLIANCE_LIST_FIELDS else text
    return check_content({"contentId": None, "rules": rules, field: value})["warningDetails"]


def fix_problem(target, fixed, rules):
    """Lý do câu sửa không dùng được, hoặc None nếu đạt. Chuỗi rỗng nghĩa là "nên xóa", được phép trừ ở tiêu đề."""
    field, original = target["field"], target["original"]
    if not fixed:
        return "rỗng (tiêu đề không được xóa)" if field in config.COMPLIANCE_FIX_REQUIRED_FIELDS else None
    limit = min(config.COMPLIANCE_FIX_MAX_RATIO * max(len(original), config.COMPLIANCE_FIX_MIN_BASE_CHARS),
                config.COMPLIANCE_SUGGESTION_MAX_CHARS[field])
    if len(fixed) > limit:
        return f"dài {len(fixed)} ký tự (câu gốc {len(original)}), tối đa {int(limit)}"
    if fixed.casefold() == original.casefold():
        return "giữ nguyên câu gốc"
    if field in config.COMPLIANCE_FIX_DIACRITIC_FIELDS and has_vietnamese_marks(original) and not has_vietnamese_marks(fixed):
        return "không có chữ tiếng Việt có dấu"
    if field == "hashtags" and (not fixed.startswith(config.COMPLIANCE_FIX_HASHTAG_PREFIX) or any(c.isspace() for c in fixed)):
        return f"hashtag phải bắt đầu bằng {config.COMPLIANCE_FIX_HASHTAG_PREFIX} và không có khoảng trắng"
    if fixed.casefold() in {x.strip().casefold() for x in target.get("others", [])}:
        return "trùng một phần tử khác trong danh sách"
    left = remaining_warnings(field, fixed, rules)
    if left:
        return "vẫn vi phạm " + ", ".join(f"{w['ruleCode']} ({w.get('matched')!r})" for w in left)
    return None


def gemini_fix(targets, deadline):
    """Gọi Gemini (model chính, lỗi thì model dự phòng) cho một lô mục cần sửa; trả về danh sách FixSuggestion."""
    system = config.COMPLIANCE_FIX_PROMPT_PATH.read_text(encoding="utf-8")
    response = call_gemini(get_client(), build_fix_input(targets), deadline, system_instruction=system, schema=FixBatch,
                           temperature=config.COMPLIANCE_FIX_TEMPERATURE)
    if response.parsed is None:
        raise ValueError("Gemini không trả JSON đúng cấu trúc yêu cầu")
    return response.parsed.items


def suggest_fixes(request, details, fix=None, deadline=None):
    """Đề xuất câu sửa cho các cảnh báo `details` của `request`. Trả về (targets, {vị trí mục: câu sửa}, {vị trí mục: lý do chưa sửa
    được}). targets không gồm mục bị chặn (is_blocked).
    fix(targets) -> [FixSuggestion] để test thay Gemini; mặc định gọi Gemini trong ngân sách COMPLIANCE_FIX_BUDGET_SECONDS."""
    targets = [t for t in fix_targets(request, details) if not is_blocked(t)]
    if not targets:
        return targets, {}, {}
    if fix is None:
        deadline = deadline or time.monotonic() + config.COMPLIANCE_FIX_BUDGET_SECONDS
        fix = lambda batch: gemini_fix(batch, deadline)      # noqa: E731
    store = {}
    failures = batch_translate.run_batches(
        list(enumerate(targets)), store, fix, lambda item: item.fixed,
        lambda target, fixed: fix_problem(target, fixed, request["rules"]), "câu",
        config.COMPLIANCE_FIX_BATCH_SIZE, config.COMPLIANCE_FIX_ROUNDS, lambda _store: None)
    return targets, store, failures


def _warning_key(w):
    return w["field"], w["itemIndex"], w["ruleCode"], w.get("start"), w.get("end")


def attach_suggestions(details, targets, store):
    """Gắn {"text", "start", "end"} vào mỗi cảnh báo có câu sửa (start/end: đoạn cần thay trong văn bản gốc của trường đó).
    Các cảnh báo cùng một câu dùng chung một câu sửa; cảnh báo chưa sửa được có khóa này = None (null), như quy ước "cùng null"
    của các trường tùy chọn trong Contract C.3."""
    by_key = {}
    for i, t in enumerate(targets):
        if i in store:
            suggestion = {"text": store[i], "start": t["start"], "end": t["end"]}
            for w in t["warnings"]:
                by_key[_warning_key(w)] = suggestion
    return [{**w, config.COMPLIANCE_SUGGESTION_FIELD: by_key.get(_warning_key(w))} for w in details]


def suggest(request, fix=None, deadline=None):
    """POST /compliance/suggest: kiểm tra như /compliance/check rồi gắn câu sửa vào các cảnh báo.
    - Request sai: ComplianceInputError (422) như /compliance/check. Không có cảnh báo: trả như /check, không gọi Gemini.
    - Gemini lỗi (hết hạn mức, quá tải, sai cấu trúc) ở lần gọi cuối mà chưa có câu sửa nào: LLMUnavailableError (503).
    - Còn lại trả 200; cảnh báo không sửa được (câu sửa vẫn vi phạm, Gemini bỏ sót, mục hàng cấm/hàng giả...) có
      suggestion = null. Mọi mục đều bị chặn thì không gọi Gemini, vẫn 200."""
    result = check_content(request)
    if not result["warningDetails"]:
        return result
    if fix is None:
        deadline = deadline or time.monotonic() + config.COMPLIANCE_FIX_BUDGET_SECONDS
        fix = lambda batch: gemini_fix(batch, deadline)      # noqa: E731
    calls = {"lastError": None}

    def recording_fix(batch):
        try:
            items = fix(batch)
        except (LLMUnavailableError, ValueError) as e:
            calls["lastError"] = e
            raise
        calls["lastError"] = None
        return items

    targets, store, failures = suggest_fixes(request, result["warningDetails"], fix=recording_fix)
    if failures:
        log.warning("Câu sửa Compliance: %d/%d mục chưa sửa được: %s", len(failures), len(targets),
                    "; ".join(f"{targets[i]['field']}: {reason}" for i, reason in failures.items()))
    if not store and calls["lastError"] is not None:
        raise LLMUnavailableError(f"không tạo được câu sửa: {calls['lastError']}")
    return {**result, "warningDetails": attach_suggestions(result["warningDetails"], targets, store)}


def apply_suggestions(content, details):
    """Áp mọi câu sửa (khác null) vào bản sao của content: thay đoạn start..end bằng text, từ vị trí lớn đến nhỏ để vị trí
    không lệch; câu sửa dùng chung bởi nhiều cảnh báo chỉ thay một lần. Đây là cách Frontend làm khi bấm "Áp dụng";
    dùng trong test và demo_smoke_test.py. Từ khóa/hashtag có text rỗng thì phần tử thành chuỗi rỗng (Frontend nên xóa hẳn)."""
    out = {k: (list(v) if isinstance(v, list) else v) for k, v in content.items()}
    spans = {}
    for w in details:
        s = w.get(config.COMPLIANCE_SUGGESTION_FIELD)
        if s:
            spans.setdefault((w["field"], w["itemIndex"]), set()).add((s["start"], s["end"], s["text"]))
    for (field, index), items in spans.items():
        text = item_text(out, field, index)
        for start, end, new in sorted(items, reverse=True):
            text = text[:start] + new + text[end:]
        if index is None:
            out[field] = text
        else:
            out[field][index] = text
    return out
