"""Thêm tên tiếng Việt cho mọi sản phẩm tham chiếu (trang sức và các ngành khác) bằng Gemini.
Chạy: python translate_names.py      (cần GEMINI_API_KEY trong .env; 141 sản phẩm khoảng 6 lần gọi, chờ giữa các lần gọi)
Kết quả nối thêm vào data/processed/product_names_vi.json ({pid: tên tiếng Việt}); sản phẩm đã có tên thì không dịch lại.
Muốn dịch lại một sản phẩm: xóa dòng của nó trong file rồi chạy lại.
Tên tiếng Việt chỉ để hiển thị; Research vẫn chấm điểm bằng tên tiếng Anh gốc."""
import sys
import time

from src import config
from src.data_loader import load_reference_products
from src.name_translator import load_names_vi, save_names_vi, translate_missing
from src.product_guard import ProductProhibitedError, ensure_product_allowed


def main():
    if not config.LLM_API_KEY:
        sys.exit(f"Thiếu {config.LLM_API_KEY_ENV} trong .env")
    products = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
    names_vi = load_names_vi()

    def after_batch(current):
        save_names_vi(current)                      # lưu sau mỗi lô: hết hạn mức giữa chừng thì không mất phần đã dịch
        print(f"  ... đã có {sum(str(p[config.PRODUCT_ID_FIELD]) in current for p in products)}/{len(products)} tên")
        time.sleep(config.CONTENT_REQUEST_DELAY_SECONDS)

    failures = translate_missing(products, names_vi, after_batch=after_batch)
    for pid, reason in failures.items():
        print(f"CHƯA DỊCH ĐƯỢC {pid}: {reason}")

    # Bộ chặn sản phẩm cấm chỉ có từ khóa tiếng Việt: có tên tiếng Việt thì kiểm thêm được hàng mang tên tiếng Anh.
    for p in products:
        pid = str(p[config.PRODUCT_ID_FIELD])
        if pid in names_vi:
            try:
                ensure_product_allowed({config.NAME_FIELD: names_vi[pid]})
            except ProductProhibitedError as e:
                print(f"CẢNH BÁO {pid} ({names_vi[pid]}): {e} [{e.rule_code}]")

    have = sum(str(p[config.PRODUCT_ID_FIELD]) in names_vi for p in products)
    print(f"\nCó tên tiếng Việt: {have}/{len(products)} sản phẩm (file {config.NAME_VI_PATH})")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
