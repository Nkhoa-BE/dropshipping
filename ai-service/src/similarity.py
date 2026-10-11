import numpy as np


def most_similar(vectors, index, top_k):
    # Yêu cầu vector đã chuẩn hóa độ dài 1 (xem embedder.embed_products).
    sims = vectors @ vectors[index]
    order = np.argsort(-sims)
    return [(int(i), float(sims[i])) for i in order if i != index][:top_k]


def evenly_spaced_indices(total, count):
    count = min(count, total)
    return np.linspace(0, total - 1, count).astype(int).tolist()