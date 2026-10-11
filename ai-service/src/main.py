import json
import time

import requests

from src import config
from src.text_cleaner import strip_html
from src.price_processor import average_variant_value
from src.data_loader import load_raw_products, filter_clean_products
from src.cj_api_client import fetch_product_detail


def build_product_record(detail):
    record = {f: detail.get(f) for f in config.KEEP_FIELDS}
    record[config.CLEAN_DESCRIPTION_KEY] = strip_html(detail.get(config.DESCRIPTION_FIELD) or "")
    variants = detail.get(config.VARIANTS_FIELD) or []
    record[config.AVG_COST_KEY] = average_variant_value(variants, config.VARIANT_COST_FIELD)
    record[config.AVG_SUGGESTED_KEY] = average_variant_value(variants, config.VARIANT_SUGGESTED_FIELD)
    return record

def run():
    raw = load_raw_products(config.RAW_PRODUCTS_PATH)
    clean = filter_clean_products(
        raw, config.PRODUCT_TYPE_FIELD, config.EXCLUDED_PRODUCT_TYPES
    )

    records, failures = [], []
    for i, product in enumerate(clean, start=1):
        pid = product[config.PRODUCT_ID_FIELD]
        try:
            detail = fetch_product_detail(
                pid, config.CJ_API_BASE_URL, config.CJ_PRODUCT_QUERY_ENDPOINT,
                config.CJ_TOKEN_HEADER, config.CJ_ACCESS_TOKEN,
                config.CJ_PRODUCT_ID_PARAM, config.REQUEST_TIMEOUT_SECONDS,
            )
            records.append(build_product_record(detail))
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