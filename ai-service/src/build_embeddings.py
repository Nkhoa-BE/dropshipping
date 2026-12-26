from src import config
from src.data_loader import load_reference_products
from src.embedder import embed_products, load_model, save_embeddings


def run():
    products = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
    pids = [str(p[config.PRODUCT_ID_FIELD]) for p in products]
    if len(set(pids)) != len(pids):
        raise ValueError("Mã sản phẩm bị trùng giữa các file tham chiếu")
    vectors = embed_products(
        load_model(config.EMBEDDING_MODEL_NAME), products, config.EMBED_TEXT_FIELDS,
        config.EMBED_TEXT_SEPARATOR, config.EMBED_NOISE_PHRASES,
    )
    save_embeddings(vectors, pids, config.EMBEDDINGS_PATH)
    print(f"Đã tạo embedding cho {len(pids)} sản phẩm: {vectors.shape}")


if __name__ == "__main__":
    run()
