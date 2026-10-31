import numpy as np


def most_similar_to(vectors, query, top_k, exclude_index=None):
    # Yêu cầu vector đã chuẩn hóa độ dài 1 (xem embedder.embed_products).
    sims = vectors @ query
    order = np.argsort(-sims)
    return [(int(i), float(sims[i])) for i in order if i != exclude_index][:top_k]


def most_similar(vectors, index, top_k):
    return most_similar_to(vectors, vectors[index], top_k, exclude_index=index)


def evenly_spaced_indices(total, count):
    count = min(count, total)
    return np.linspace(0, total - 1, count).astype(int).tolist()