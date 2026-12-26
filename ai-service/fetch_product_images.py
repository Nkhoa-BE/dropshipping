"""Lấy link ảnh chính trên CJ cho mọi sản phẩm tham chiếu còn thiếu ảnh (trang sức và các ngành khác).
Chạy: python fetch_product_images.py      (cần CJ_ACCESS_TOKEN trong .env; mỗi sản phẩm thiếu ảnh tốn 1 giây vì CJ cho 1 yêu cầu/giây)
Kết quả nối thêm vào data/processed/product_images.json ({pid: link}); sản phẩm đã có ảnh thì không gọi lại."""
import sys

from src import config
from src.catalog_images import collect_images
from src.data_loader import load_reference_products


def main():
    if not config.CJ_ACCESS_TOKEN:
        sys.exit("Thiếu CJ_ACCESS_TOKEN trong .env")
    pids = [str(p[config.PRODUCT_ID_FIELD]) for p in load_reference_products(config.REFERENCE_PRODUCT_PATHS)]
    images, failures = collect_images(pids)
    for pid, reason in failures.items():
        print(f"KHÔNG LẤY ĐƯỢC ẢNH {pid}: {reason}")
    have = sum(pid in images for pid in pids)
    print(f"\nCó ảnh: {have}/{len(pids)} sản phẩm tham chiếu (file {config.CATALOG_IMAGES_PATH})")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
