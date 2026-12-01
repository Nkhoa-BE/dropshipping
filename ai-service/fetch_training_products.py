"""Lấy dữ liệu để train model A (đoán tốc độ niêm yết của sản phẩm): khoảng 1.000 sản phẩm CJ ngoài bộ tham chiếu.
Chạy: python fetch_training_products.py              (cần CJ_ACCESS_TOKEN trong .env; khoảng 18-25 phút vì CJ cho 1 yêu cầu/giây)
      python fetch_training_products.py --limit 1    (thử 1 danh mục, KHÔNG ghi file)

Dùng lại collect() của bộ tham chiếu: cùng 50 danh mục, cùng cách bỏ hàng nhà cung cấp, hàng cấm, mã loại bằng tay, mã trùng.
Bỏ thêm mọi mã đã có trong bộ tham chiếu (trang sức + hàng CJ ngành khác) để dữ liệu train không lẫn vào bộ tham chiếu. Ghi:
  data/processed/products_cj_train.json   sản phẩm đã làm sạch, cùng dạng products_clean.json
  data/raw/cj_train_fetch_log.json        ngày lấy, mọi ứng viên đã xét và lý do bỏ
Không đụng tới REFERENCE_PRODUCT_PATHS, nên điểm Research hiện tại không đổi."""
import json
import sys
import time
from datetime import datetime

from src import config
from src.cj_collect import collect, shortages
from src.cj_fetchers import fetch_detail, make_fetch_list
from src.demand_signal import listing_rate


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def parse_limit(argv):
    """--limit N: chỉ thử N danh mục đầu, không ghi file. Không có thì chạy đủ và ghi."""
    if "--limit" not in argv:
        return None
    return int(argv[argv.index("--limit") + 1])


def reference_pids():
    pids = []
    for path in config.REFERENCE_PRODUCT_PATHS:
        pids += [p[config.PRODUCT_ID_FIELD] for p in read_json(path)]
    return pids


def summarize(records):
    """Vài con số để biết dữ liệu có dùng được không: số sản phẩm theo ngành và phân bố tốc độ niêm yết."""
    groups = {}
    for r in records:
        top_level = r[config.CATEGORY_NAME_FIELD].split(" > ")[0]
        groups[top_level] = groups.get(top_level, 0) + 1
    rates = sorted(listing_rate(r) for r in records)
    zero = sum(1 for r in rates if r == 0)
    pick = lambda q: rates[min(int(q * len(rates)), len(rates) - 1)]
    return groups, zero, [pick(q) for q in (0.1, 0.25, 0.5, 0.75, 0.9)], rates[-1]


def main():
    if not config.CJ_ACCESS_TOKEN:
        sys.exit("Thiếu CJ_ACCESS_TOKEN trong .env")
    limit = parse_limit(sys.argv)
    categories = read_json(config.CJ_SELECTED_CATEGORIES_PATH)["categories"]
    if limit:
        categories = categories[:limit]
    excluded = {}
    if config.CJ_EXCLUDED_PIDS_PATH.exists():
        excluded = {pid: info["reason"] for pid, info in read_json(config.CJ_EXCLUDED_PIDS_PATH)["excluded"].items()}
    fetch_list = make_fetch_list(config.MODEL_TRAIN_CANDIDATES)
    try:
        fetch_list(categories[0]["categoryId"])           # thử trước 1 lần: token hết hạn thì dừng ngay, không chạy 20 phút vô ích
    except Exception as e:
        sys.exit(f"Không gọi được CJ ({e}). Kiểm tra CJ_ACCESS_TOKEN trong .env")
    time.sleep(config.REQUEST_DELAY_SECONDS)

    started = datetime.now().astimezone().isoformat(timespec="seconds")   # ghi vào fetchedAt của từng sản phẩm
    done = {"n": 0}

    def pause():
        done["n"] += 1
        if done["n"] % 20 == 0:
            print(f"  ... đã gọi CJ {done['n']} lần", flush=True)
        time.sleep(config.REQUEST_DELAY_SECONDS)

    records, log = collect(categories, reference_pids(), fetch_list, fetch_detail,
                           config.MODEL_TRAIN_PER_CATEGORY, started, pause, excluded)

    groups, zero, quantiles, top = summarize(records) if records else ({}, 0, [], 0)
    print(f"\nLẤY ĐƯỢC {len(records)} sản phẩm ({done['n']} lần gọi CJ)")
    print("Theo ngành:", groups)
    print(f"Tốc độ niêm yết (lượt/tháng): có {zero} sản phẩm bằng 0; phân vị 10/25/50/75/90% = "
          f"{[round(q, 2) for q in quantiles]}; lớn nhất {top:.1f}")
    for path, kept in shortages(log, config.MODEL_TRAIN_PER_CATEGORY):
        print(f"THIẾU | {path}: chỉ giữ được {kept}")
    for e in log:
        if "error" in e:
            print(f"LỖI   | {e['path']}: {e['error']}")
    if limit:
        print("\n(Chạy thử --limit nên KHÔNG ghi file.)")
        return
    config.MODEL_TRAIN_PRODUCTS_PATH.write_text(
        json.dumps(records, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    config.MODEL_TRAIN_LOG_PATH.write_text(json.dumps(
        {"fetchedAt": started, "endpoint": config.CJ_PRODUCT_LIST_ENDPOINT, "candidatesPerCategory": config.MODEL_TRAIN_CANDIDATES,
         "keptPerCategory": config.MODEL_TRAIN_PER_CATEGORY, "apiCalls": done["n"], "categories": log},
        ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"ĐÃ GHI {config.MODEL_TRAIN_PRODUCTS_PATH}")


if __name__ == "__main__":
    main()
