import re
import unicodedata


def normalize(text):
    return unicodedata.normalize("NFC", text).lower()


def _phrase_pattern(phrase):
    # Chỉ đặt ranh giới ở phía có ký tự chữ/số, để ".com" và "www." vẫn khớp.
    left = r"(?<!\w)" if re.match(r"\w", phrase[0]) else ""
    right = r"(?!\w)" if re.match(r"\w", phrase[-1]) else ""
    return re.compile(left + re.escape(phrase) + right)


def compile_term(term):
    if term["kind"] == "regex":
        return re.compile(term["text"])
    return _phrase_pattern(normalize(term["text"]))


def find_matches(text, term):
    """text phải là văn bản đã qua normalize(). Trả về các đoạn khớp kèm vị trí."""
    return [
        {"start": m.start(), "end": m.end(), "matched": m.group()}
        for m in compile_term(term).finditer(text)
    ]
