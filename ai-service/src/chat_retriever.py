"""Thông tin cho chatbot: các đoạn tài liệu, sản phẩm Kho gần với câu hỏi (embedding đa ngôn ngữ, cosine) và sản phẩm
điểm cao nhất theo danh mục. Tài liệu ngắn (khoảng 10.000 ký tự) nên được gửi cả cho Gemini, không chọn lọc: đo 11/12/2026,
chọn 4 đoạn theo độ giống trượt 6/19 câu hỏi đời thường và làm trả lời sai. Không gọi Gemini."""
import json

import numpy as np

from src import config


def load_sections(directory):
    """[{id, title, text}] từ các file *.md: dòng "# " là tên tài liệu, mỗi mục "## " là một đoạn, id = "<tên file>#<số>"."""
    sections = []
    for path in sorted(directory.glob("*.md")):
        document, heading, body, number = path.stem, None, [], 0
        for line in path.read_text(encoding="utf-8").splitlines() + ["## "]:     # dòng "## " cuối để đóng mục sau cùng
            if line.startswith("## "):
                if heading:
                    number += 1
                    sections.append({"id": f"{path.stem}#{number}", "title": f"{document}: {heading}",
                                     "text": "\n".join(body).strip()})
                heading, body = line[3:].strip(), []
            elif line.startswith("# "):
                document = line[2:].strip()
            else:
                body.append(line)
    if not sections:
        raise ValueError(f"không có tài liệu chatbot nào trong {directory}")
    return sections


def load_catalog():
    return json.loads(config.CATALOG_SEED_PATH.read_text(encoding="utf-8"))


def product_name(product):
    return product.get(config.CATALOG_NAME_VI_FIELD) or product["name"]


class Retriever:
    def __init__(self, model, sections, catalog):
        self._model = model
        self.sections = sections
        self.catalog = catalog
        self._product_vectors = self._encode([f"{product_name(p)}. {p['category']}" for p in catalog])

    def _encode(self, texts):
        return np.asarray(self._model.encode(texts, normalize_embeddings=True))

    def _closest(self, vectors, query, count, minimum):
        similarity = vectors @ self._encode([query])[0]
        return [(int(i), float(similarity[i])) for i in np.argsort(-similarity)[:count] if similarity[i] >= minimum]

    def search_products(self, query):
        return [self.catalog[i] for i, _ in
                self._closest(self._product_vectors, query, config.CHAT_PRODUCT_TOP_K, config.CHAT_PRODUCT_MIN_SIMILARITY)]

    def categories_in(self, query):
        """Danh mục Kho được nhắc trong câu hỏi (đúng tên hoặc theo CHAT_CATEGORY_ALIASES); rỗng = không nhắc."""
        text = query.lower()
        found = [c for c in config.CATALOG_ALLOWED_CATEGORIES if c.lower() in text]
        for alias, categories in config.CHAT_CATEGORY_ALIASES.items():
            if f" {alias} " in f" {text} ".replace("?", " ").replace(",", " ").replace(".", " "):
                found.extend(categories)
        return list(dict.fromkeys(found))

    def top_products(self, categories=()):
        pool = [p for p in self.catalog if not categories or p["category"] in categories]
        return sorted(pool, key=lambda p: -p["overallScore"])[:config.CHAT_TOP_PRODUCTS]
