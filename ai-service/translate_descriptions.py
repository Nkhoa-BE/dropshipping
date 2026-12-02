"""Dịch mô tả tiếng Anh của các sản phẩm Kho (cả bộ tham chiếu trừ mã trong catalog_excluded_pids.json) sang tiếng Việt
bằng Gemini (cột descriptionVi của file seed Kho).
Chạy: python translate_descriptions.py      (cần GEMINI_API_KEY trong .env; mỗi lô 8 mô tả, chờ giữa các lần gọi)
Kết quả nối thêm vào data/processed/product_descriptions_vi.json ({pid: mô tả tiếng Việt}); sản phẩm đã có thì không dịch lại.
Muốn dịch lại một sản phẩm: xóa dòng của nó trong file rồi chạy lại.
Mô tả tiếng Việt chỉ để hiển thị; Research và Content vẫn dùng mô tả tiếng Anh gốc.
File seed chỉ có cột này khi CATALOG_INCLUDE_DESCRIPTION_VI = True (xem src/config.py)."""
import sys
import time

from src import config
from src.catalog_export import load_excluded_pids, split_excluded
from src.data_loader import load_reference_products
from src.description_translator import load_descriptions_vi, save_descriptions_vi, translate_missing
from src.product_guard import ProductProhibitedError, ensure_product_allowed


def main():
    if not config.LLM_API_KEY:
        sys.exit(f"Thiếu {config.LLM_API_KEY_ENV} trong .env")
    products, _ = split_excluded(load_reference_products(config.REFERENCE_PRODUCT_PATHS), load_excluded_pids())
    descriptions_vi = load_descriptions_vi()

    def after_batch(current):
        save_descriptions_vi(current)               # lưu sau mỗi lô: hết hạn mức giữa chừng thì không mất phần đã dịch
        print(f"  ... đã có {sum(str(p[config.PRODUCT_ID_FIELD]) in current for p in products)}/{len(products)} mô tả", flush=True)
        time.sleep(config.CONTENT_REQUEST_DELAY_SECONDS)

    failures = translate_missing(products, descriptions_vi, after_batch=after_batch)
    for pid, reason in failures.items():
        print(f"CHƯA DỊCH ĐƯỢC {pid}: {reason}")

    # Bộ chặn sản phẩm cấm chỉ có từ khóa tiếng Việt: kiểm thêm bản dịch để thấy hàng mang mô tả tiếng Anh khó nhận ra.
    for p in products:
        pid = str(p[config.PRODUCT_ID_FIELD])
        if pid in descriptions_vi:
            try:
                ensure_product_allowed({config.CLEAN_DESCRIPTION_KEY: descriptions_vi[pid]})
            except ProductProhibitedError as e:
                print(f"CẢNH BÁO {pid}: {e} [{e.rule_code}]")

    have = sum(str(p[config.PRODUCT_ID_FIELD]) in descriptions_vi for p in products)
    print(f"\nCó mô tả tiếng Việt: {have}/{len(products)} sản phẩm (file {config.DESC_VI_PATH})")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
