"""Lấy thêm sản phẩm CJ các ngành ngoài trang sức cho bộ tham chiếu của Research.
Chạy: python fetch_cj_products.py      (cần CJ_ACCESS_TOKEN trong .env; khoảng 3-5 phút vì CJ cho 1 yêu cầu/giây)

Đọc danh mục từ data/sources/cj_selected_categories.json, gọi /product/listV2 lấy ứng viên, /product/query lấy chi tiết,
bỏ hàng của nhà cung cấp, sản phẩm cấm và mã trùng, giữ CJ_PRODUCTS_PER_CATEGORY sản phẩm mỗi danh mục. Ghi:
  data/processed/products_cj_extra.json   sản phẩm đã làm sạch (cùng dạng products_clean.json)
  data/raw/cj_extra_fetch_log.json        ngày lấy, mọi ứng viên đã xét và lý do bỏ
  data/processed/product_images.json      link ảnh chính của sản phẩm mới (thêm 1 giây mỗi sản phẩm)
Sau đó chạy: python translate_names.py (tên tiếng Việt) và python -m src.build_embeddings"""
import json
import sys
import time
from datetime import datetime

from src import config
from src.catalog_images import collect_images
from src.cj_api_client import cj_get, fetch_product_detail, list_v2_products
from src.cj_collect import collect, shortages


def fetch_list(category_id):
    data = cj_get(config.CJ_API_BASE_URL, config.CJ_PRODUCT_LIST_ENDPOINT, config.CJ_TOKEN_HEADER, config.CJ_ACCESS_TOKEN,
                  {config.CJ_LIST_CATEGORY_PARAM: category_id, config.CJ_LIST_PAGE_PARAM: 1,
                   config.CJ_LIST_SIZE_PARAM: config.CJ_LIST_CANDIDATES},
                  config.REQUEST_TIMEOUT_SECONDS)
    return list_v2_products(data)


def fetch_detail(pid):
    return fetch_product_detail(pid, config.CJ_API_BASE_URL, config.CJ_PRODUCT_QUERY_ENDPOINT, config.CJ_TOKEN_HEADER,
                                config.CJ_ACCESS_TOKEN, config.CJ_PRODUCT_ID_PARAM, config.REQUEST_TIMEOUT_SECONDS)


def main():
    if not config.CJ_ACCESS_TOKEN:
        sys.exit("Thiếu CJ_ACCESS_TOKEN trong .env")
    categories = json.loads(config.CJ_SELECTED_CATEGORIES_PATH.read_text(encoding="utf-8"))["categories"]
    jewelry = json.loads(config.PROCESSED_PRODUCTS_PATH.read_text(encoding="utf-8"))
    excluded = {}
    if config.CJ_EXCLUDED_PIDS_PATH.exists():
        excluded = {pid: info["reason"] for pid, info in
                    json.loads(config.CJ_EXCLUDED_PIDS_PATH.read_text(encoding="utf-8"))["excluded"].items()}
    started = datetime.now().astimezone().isoformat(timespec="seconds")   # có múi giờ, ghi vào fetchedAt của từng sản phẩm
    done = {"n": 0}

    def pause():
        done["n"] += 1
        if done["n"] % 20 == 0:
            print(f"  ... đã gọi CJ {done['n']} lần")
        time.sleep(config.REQUEST_DELAY_SECONDS)

    records, log = collect(categories, [p[config.PRODUCT_ID_FIELD] for p in jewelry],
                           fetch_list, fetch_detail, config.CJ_PRODUCTS_PER_CATEGORY, started, pause, excluded)

    config.CJ_EXTRA_PRODUCTS_PATH.write_text(
        json.dumps(records, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    config.CJ_EXTRA_LOG_PATH.write_text(json.dumps(
        {"fetchedAt": started, "endpoint": config.CJ_PRODUCT_LIST_ENDPOINT, "candidatesPerCategory": config.CJ_LIST_CANDIDATES,
         "keptPerCategory": config.CJ_PRODUCTS_PER_CATEGORY, "apiCalls": done["n"], "categories": log},
        ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")

    print(f"\nĐÃ GHI {len(records)} sản phẩm vào {config.CJ_EXTRA_PRODUCTS_PATH} ({done['n']} lần gọi CJ)")
    for path, kept in shortages(log, config.CJ_PRODUCTS_PER_CATEGORY):
        print(f"THIẾU | {path}: chỉ giữ được {kept}")
    for e in log:
        if "error" in e:
            print(f"LỖI   | {e['path']}: {e['error']}")

    print("
Lấy ảnh cho sản phẩm mới:")
    _, failures = collect_images([str(r[config.PRODUCT_ID_FIELD]) for r in records])
    for pid, reason in failures.items():
        print(f"KHÔNG LẤY ĐƯỢC ẢNH {pid}: {reason} (chạy lại: python fetch_product_images.py)")


if __name__ == "__main__":
    main()
