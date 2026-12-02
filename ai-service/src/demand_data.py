"""Dữ liệu train của model A: sản phẩm CJ (products_cj_train.json), vector embedding của chúng và nhãn D.
Dùng chung cho train_demand_model.py (so sánh) và export_demand_model.py (train bản cuối)."""
import json

import numpy as np

from src import config
from src.demand_signal import demand_problems, demand_value
from src.embedder import embed_products, load_embeddings, load_model, save_embeddings


def train_vectors(products):
    """Embedding của dữ liệu train, lưu lại để lần sau không phải tính lại; đổi danh sách sản phẩm thì tính lại.
    Cùng model và cùng cách ghép chữ như bộ tham chiếu (EMBED_TEXT_FIELDS), nên model A nhìn cùng loại vector với kNN."""
    pids = [str(p[config.PRODUCT_ID_FIELD]) for p in products]
    if config.MODEL_TRAIN_EMBEDDINGS_PATH.exists():
        vectors, saved = load_embeddings(config.MODEL_TRAIN_EMBEDDINGS_PATH)
        if saved == pids:
            return vectors
    vectors = embed_products(load_model(config.EMBEDDING_MODEL_NAME), products, config.EMBED_TEXT_FIELDS,
                             config.EMBED_TEXT_SEPARATOR, config.EMBED_NOISE_PHRASES)
    save_embeddings(vectors, pids, config.MODEL_TRAIN_EMBEDDINGS_PATH)
    return vectors


def load_training_set():
    """(sản phẩm, vector, nhãn). Sản phẩm không tính được nhãn thì ném ValueError thay vì lặng lẽ bỏ qua."""
    products = json.loads(config.MODEL_TRAIN_PRODUCTS_PATH.read_text(encoding="utf-8"))
    problems = demand_problems(products)
    if problems:
        raise ValueError(f"{len(problems)} sản phẩm train không tính được nhãn: " + "; ".join(problems[:3]))
    return products, train_vectors(products), np.array([demand_value(p) for p in products])
