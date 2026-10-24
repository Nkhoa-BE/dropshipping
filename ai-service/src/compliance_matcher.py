import re
import unicodedata

import regex

from src import config


def normalize(text):
    return unicodedata.normalize(config.COMPLIANCE_NORMALIZATION_FORM, text).lower()


def _phrase_pattern(phrase):
    # Chỉ đặt ranh giới ở phía có ký tự chữ/số, để ".com" và "www." vẫn khớp.
    left = r"(?<!\w)" if re.match(r"\w", phrase[0]) else ""
    right = r"(?!\w)" if re.match(r"\w", phrase[-1]) else ""
    return regex.compile(left + regex.escape(phrase) + right)


def compile_term(term):
    if term["kind"] == config.COMPLIANCE_KIND_REGEX:
        return regex.compile(term["text"])
    return _phrase_pattern(normalize(term["text"]))


def find_matches(text, term):
    """text phải là văn bản đã qua normalize(). Trả về các đoạn khớp kèm vị trí."""
    return [
        {"start": m.start(), "end": m.end(), "matched": m.group()}
        for m in compile_term(term).finditer(text)
    ]


def normalize_with_map(text):
    """Trả về (văn bản đã chuẩn hóa, spans). spans[i] = (start, end) là đoạn của
    văn bản GỐC sinh ra ký tự thứ i của văn bản đã chuẩn hóa (đơn vị: code point).

    Chuẩn hóa theo từng nhóm "ký tự gốc + các dấu đi kèm" vì đó là đơn vị mà NFC ghép lại,
    nhờ vậy vẫn biết mỗi ký tự sau chuẩn hóa nằm ở đâu trong văn bản gốc."""
    chars, spans = [], []
    i, n = 0, len(text)
    while i < n:
        j = i + 1
        while j < n and unicodedata.combining(text[j]):
            j += 1
        for ch in normalize(text[i:j]):
            chars.append(ch)
            spans.append((i, j))
        i = j
    return "".join(chars), spans


def _normalized_spans(normalized, term, timeout=None):
    """Các đoạn (start, end) của mẫu trong văn bản đã chuẩn hóa, bỏ đoạn rỗng.
    Ném TimeoutError nếu regex chạy quá timeout (giây)."""
    return [
        (m.start(), m.end())
        for m in compile_term(term).finditer(normalized, timeout=timeout)
        if m.end() > m.start()
    ]


def find_matches_original(text, term, prepared=None, exceptions=(), timeout=None):
    """Như find_matches nhưng nhận văn bản GỐC; start/end và matched tính trên văn bản gốc
    (0-based, end không bao gồm, đơn vị code point).

    prepared: kết quả normalize_with_map(text), truyền vào để dùng lại khi kiểm nhiều mẫu.
    exceptions: danh sách term; đoạn khớp nằm trọn trong một đoạn ngoại lệ thì bị bỏ qua
    (ví dụ mẫu "số 1" có ngoại lệ "size số 1")."""
    normalized, spans = prepared or normalize_with_map(text)
    skip = [pair for ex in exceptions for pair in _normalized_spans(normalized, ex, timeout)]
    found = []
    for s, e in _normalized_spans(normalized, term, timeout):
        if any(es <= s and e <= ee for es, ee in skip):
            continue
        start, end = spans[s][0], spans[e - 1][1]
        found.append({"start": start, "end": end, "matched": text[start:end]})
    return found
