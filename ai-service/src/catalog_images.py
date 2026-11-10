import json
import time

import requests

from src import config
from src.cj_api_client import fetch_product_detail


def pick_main_image(detail):
    """Link ảnh chính từ chi tiết sản phẩm CJ, hoặc None nếu không có link https.
    productImage là chuỗi JSON của một mảng link (phần tử đầu là ảnh chính); bigImage là dự phòng."""
    value = detail.get(config.CJ_IMAGE_FIELD)
    candidates = []
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except ValueError:
            parsed = value
        candidates = parsed if isinstance(parsed, list) else [parsed]
    candidates.append(detail.get(config.CJ_MAIN_IMAGE_FIELD))
    return next((u for u in candidates if isinstance(u, str) and u.startswith(config.CATALOG_IMAGE_URL_PREFIX)), None)


def load_images():
    if not config.CATALOG_IMAGES_PATH.exists():
        return {}
    return json.loads(config.CATALOG_IMAGES_PATH.read_text(encoding="utf-8"))


def collect_images(pids):
    """Gọi CJ lấy ảnh chính cho các pid chưa có trong file ảnh (chạy lại chỉ gọi phần còn thiếu), rồi lưu file.
    Trả về (images, failures); failures là {pid: lý do}."""
    images = load_images()
    failures = {}
    todo = [p for p in pids if p not in images]
    for i, pid in enumerate(todo, start=1):
        try:
            detail = fetch_product_detail(
                pid, config.CJ_API_BASE_URL, config.CJ_PRODUCT_QUERY_ENDPOINT, config.CJ_TOKEN_HEADER,
                config.CJ_ACCESS_TOKEN, config.CJ_PRODUCT_ID_PARAM, config.REQUEST_TIMEOUT_SECONDS)
            url = pick_main_image(detail)
            if url is None:
                failures[pid] = "CJ không trả link ảnh https"
            else:
                images[pid] = url
        except (requests.RequestException, RuntimeError) as e:
            failures[pid] = str(e)
        print(f"[{i}/{len(todo)}] {pid} {'OK' if pid in images else 'LỖI'}")
        time.sleep(config.REQUEST_DELAY_SECONDS)
    config.CATALOG_IMAGES_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.CATALOG_IMAGES_PATH.write_text(
        json.dumps(images, ensure_ascii=False, indent=config.JSON_INDENT), encoding="utf-8")
    return images, failures
