import json
import re
from pathlib import Path


def load_glossary(path):
    """Bảng {từ tiếng Anh: [các cách gọi tiếng Việt của loại sản phẩm đó]}."""
    return json.loads(Path(path).read_text(encoding="utf-8"))


def english_hints(name, glossary):
    """Các từ tiếng Anh ứng với loại sản phẩm tìm thấy trong tên (theo thứ tự bảng, không lặp).
    Chỉ tìm trong tên: mô tả hay nhắc loại khác (ví dụ "tặng kèm nhẫn") và sẽ làm sai loại."""
    text = name.lower()
    return [
        english for english, terms in glossary.items()
        if any(re.search(rf"\b{re.escape(term)}\b", text) for term in terms)
    ]
