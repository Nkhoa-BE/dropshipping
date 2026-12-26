import json
import time

from src import config
from src.content_generator import generate_validated


def load_json(path):
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}


def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=config.JSON_INDENT),
        encoding="utf-8",
    )


def generate_batch(products):
    cache = load_json(config.CONTENT_OUTPUT_PATH)
    failures = {}

    for product in products:
        pid = product[config.PRODUCT_ID_FIELD]
        if pid in cache:
            continue

        try:
            result = generate_validated(product)
        except Exception as e:
            failures[pid] = {"errors": [f"{type(e).__name__}: {e}"], "attempts": 0}
        else:
            if result["content"] and not result["errors"]:
                cache[pid] = {
                    "content": result["content"],
                    "warnings": result["warnings"],
                    "attempts": result["attempts"],
                }
                save_json(config.CONTENT_OUTPUT_PATH, cache)
            else:
                failures[pid] = {
                    "errors": result["errors"],
                    "attempts": result["attempts"],
                }

        time.sleep(config.CONTENT_REQUEST_DELAY_SECONDS)

    save_json(config.CONTENT_FAILURES_PATH, failures)
    return cache, failures