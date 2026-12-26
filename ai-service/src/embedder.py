import numpy as np
from sentence_transformers import SentenceTransformer
from src.text_cleaner import remove_phrases


def build_text(product, fields, separator, noise_phrases=None):
    text = separator.join(str(product[f]) for f in fields if product.get(f))
    if noise_phrases:
        text = remove_phrases(text, noise_phrases)
    return text


def load_model(model_name):
    return SentenceTransformer(model_name)


def embed_products(model, products, fields, separator, noise_phrases=None):
    # normalize_embeddings=True là hợp đồng với similarity.most_similar:
    # hàm đó dùng tích vô hướng, chỉ đúng khi mọi vector có độ dài 1.
    texts = [build_text(p, fields, separator, noise_phrases) for p in products]
    return model.encode(texts, normalize_embeddings=True)


def save_embeddings(vectors, pids, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    np.savez(path, vectors=vectors, pids=np.array([str(p) for p in pids]))


def load_embeddings(path):
    data = np.load(path)
    return data["vectors"], data["pids"].tolist()