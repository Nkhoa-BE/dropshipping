"""Xuất data/seed/catalog_products.json (Contract V2.5 A.12) cho Backend.
Cách dùng (từ ai-service/):
    python export_catalog.py                 dùng file ảnh đã có; chỉ gọi CJ cho sản phẩm còn thiếu ảnh
    python export_catalog.py --skip-images   không gọi CJ (thiếu ảnh thì báo lỗi, không ghi file)
File chỉ được ghi khi qua mọi điều kiện của seeder; không qua thì in lỗi và thoát mã 1."""
import argparse
import json
import sys

from src import config
from src.catalog_export import build_catalog, catalog_pid_tail_report, validate_catalog
from src.catalog_images import collect_images, load_images
from src.name_translator import load_names_vi
from src.research_scorer import ResearchScorer


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--skip-images", action="store_true", help="không gọi CJ lấy ảnh")
    args = parser.parse_args()

    products = json.loads(config.PROCESSED_PRODUCTS_PATH.read_text(encoding="utf-8"))
    category_map = json.loads(config.CATALOG_CATEGORY_MAP_PATH.read_text(encoding="utf-8"))
    pids = [str(p[config.PRODUCT_ID_FIELD]) for p in products]

    if args.skip_images:
        images = load_images()
    else:
        images, failures = collect_images(pids)
        for pid, reason in failures.items():
            print(f"KHÔNG LẤY ĐƯỢC ẢNH {pid}: {reason}")

    entries = build_catalog(ResearchScorer.load(), products, images, category_map, load_names_vi())
    problems = validate_catalog(entries)
    if problems:
        print(f"\nKHÔNG ĐẠT: {len(problems)} lỗi, KHÔNG ghi file")
        for line in problems:
            print("  -", line)
        return 1

    config.CATALOG_SEED_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.CATALOG_SEED_PATH.write_text(
        json.dumps(entries, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    ends, total = catalog_pid_tail_report(entries)
    print(f"\nĐÃ GHI {len(entries)} sản phẩm vào {config.CATALOG_SEED_PATH}")
    print(f"Thông tin: {ends}/{total} pid kết thúc bằng '{config.CATALOG_ZERO_SUFFIX}' (định dạng pid CJ, không phải làm tròn)")
    print(f"Điểm tính sẵn dùng giá nguồn CJ làm giá vốn: {config.CATALOG_SCORE_USES_SOURCE_COST}")
    print(f"Có cột tên tiếng Việt ({config.CATALOG_NAME_VI_FIELD}): {config.CATALOG_INCLUDE_NAME_VI}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
