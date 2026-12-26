import json
import time
from datetime import datetime

import requests

from src import config
from src.text_cleaner import strip_html, normalize_separators, strip_trailing_markers
from src.price_processor import average_variant_value, round_price, usd_to_vnd
from src.data_loader import load_raw_products, filter_clean_products
from src.cj_api_client import fetch_product_detail


def build_product_record(detail):
    record = {f: detail.get(f) for f in config.KEEP_FIELDS}
    record[config.CATEGORY_NAME_FIELD] = normalize_separators(
        record[config.CATEGORY_NAME_FIELD] or "",
        config.CATEGORY_PATH_SEPARATOR, config.CATEGORY_PATH_ALT_SEPARATORS,
    )
    record[config.CLEAN_DESCRIPTION_KEY] = strip_trailing_markers(
        strip_html(detail.get(config.DESCRIPTION_FIELD) or ""),
        config.DESCRIPTION_TRAILING_MARKERS,
    )
    variants = detail.get(config.VARIANTS_FIELD) or []
    cost = average_variant_value(variants, config.VARIANT_COST_FIELD)
    suggested = average_variant_value(variants, config.VARIANT_SUGGESTED_FIELD)
    record[config.AVG_COST_KEY] = round_price(cost, config.PRICE_DECIMALS)
    record[config.AVG_SUGGESTED_KEY] = round_price(suggested, config.PRICE_DECIMALS)
    record[config.AVG_COST_VND_KEY] = usd_to_vnd(cost, config.USD_VND_RATE)
    record[config.AVG_SUGGESTED_VND_KEY] = usd_to_vnd(suggested, config.USD_VND_RATE)
    return record

def run():
    raw = load_raw_products(config.RAW_PRODUCTS_PATH)
    clean = filter_clean_products(
        raw, config.PRODUCT_TYPE_FIELD, config.EXCLUDED_PRODUCT_TYPES
    )

    records, failures = [], []
    fetched_at = datetime.now().astimezone().isoformat(timespec="seconds")   # D cần tuổi sản phẩm lúc lấy (src/demand_signal.py)
    for i, product in enumerate(clean, start=1):
        pid = product[config.PRODUCT_ID_FIELD]
        try:
            detail = fetch_product_detail(
                pid, config.CJ_API_BASE_URL, config.CJ_PRODUCT_QUERY_ENDPOINT,
                config.CJ_TOKEN_HEADER, config.CJ_ACCESS_TOKEN,
                config.CJ_PRODUCT_ID_PARAM, config.REQUEST_TIMEOUT_SECONDS,
            )
            records.append({**build_product_record(detail), config.FETCHED_AT_FIELD: fetched_at})
        except (requests.RequestException, RuntimeError) as e:
            failures.append({config.PRODUCT_ID_FIELD: pid, "error": str(e)})
        print(f"[{i}/{len(clean)}] {pid}")
        time.sleep(config.REQUEST_DELAY_SECONDS)

    config.PROCESSED_PRODUCTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(config.PROCESSED_PRODUCTS_PATH, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=config.JSON_INDENT)

    print(f"Xong: {len(records)} thành công, {len(failures)} lỗi")
    return records, failures


if __name__ == "__main__":
    run()