import json
from pathlib import Path


def load_raw_products(path):
    with open(Path(path), encoding="utf-8") as f:
        return json.load(f)


def load_reference_products(paths):
    """Nối nhiều file sản phẩm thành một danh sách; mã sản phẩm phải khác nhau giữa các file."""
    products = []
    for path in paths:
        products.extend(load_raw_products(path))
    return products


def filter_clean_products(products, type_field, excluded_types):
    return [p for p in products if p.get(type_field) not in excluded_types]