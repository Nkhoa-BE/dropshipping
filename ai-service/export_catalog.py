"""Xuất data/seed/catalog_products.json (Contract V2.5 A.12, mở rộng V2.12) cho Backend.
Cách dùng (từ ai-service/):
    python export_catalog.py                 dùng file ảnh đã có; chỉ gọi CJ cho sản phẩm còn thiếu ảnh
    python export_catalog.py --skip-images   không gọi CJ (thiếu ảnh thì báo lỗi, không ghi file)
Xuất cả bộ tham chiếu (trang sức + hàng CJ các ngành khác, config.REFERENCE_PRODUCT_PATHS) trừ các mã trong
data/sources/catalog_excluded_pids.json (in ra kèm lý do). Điểm tính sẵn dùng đúng hàm của /research/score và loại chính
sản phẩm đó khỏi tập so sánh. Danh mục của hàng ngành khác khớp theo categoryId (cj_selected_categories.json).
File chỉ được ghi khi qua mọi điều kiện của seeder; không qua thì in lỗi và thoát mã 1."""
import argparse
import json
import sys
from collections import Counter

from src import config
from src.catalog_export import (build_catalog, catalog_pid_tail_report, category_id_map, load_excluded_pids, split_excluded,
                                validate_catalog)
from src.catalog_images import collect_images, load_images
from src.data_loader import load_reference_products
from src.description_translator import load_descriptions_vi
from src.name_translator import load_names_vi
from src.research_scorer import ResearchScorer


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--skip-images", action="store_true", help="không gọi CJ lấy ảnh")
    args = parser.parse_args()

    products, dropped = split_excluded(load_reference_products(config.REFERENCE_PRODUCT_PATHS), load_excluded_pids())
    category_map = json.loads(config.CATALOG_CATEGORY_MAP_PATH.read_text(encoding="utf-8"))
    category_ids = category_id_map(json.loads(config.CJ_SELECTED_CATEGORIES_PATH.read_text(encoding="utf-8"))["categories"])
    pids = [str(p[config.PRODUCT_ID_FIELD]) for p in products]
    for pid, name, reason in dropped:
        print(f"KHÔNG ĐƯA VÀO KHO {pid} ({name[:40]}): {reason}")

    if args.skip_images:
        images = load_images()
    else:
        images, failures = collect_images(pids)
        for pid, reason in failures.items():
            print(f"KHÔNG LẤY ĐƯỢC ẢNH {pid}: {reason}")

    entries = build_catalog(ResearchScorer.load(), products, images, category_map, load_names_vi(), load_descriptions_vi(),
                            category_ids)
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
    by_category = Counter(e["category"] for e in entries)
    print(f"\nĐÃ GHI {len(entries)} sản phẩm, {len(by_category)} danh mục vào {config.CATALOG_SEED_PATH}")
    for name in config.CATALOG_ALLOWED_CATEGORIES:
        print(f"  {by_category.get(name, 0):>3}  {name}")
    print(f"Không đưa vào Kho: {len(dropped)} sản phẩm (vẫn nằm trong bộ tham chiếu để chấm điểm)")
    print(f"Thông tin: {ends}/{total} pid kết thúc bằng '{config.CATALOG_ZERO_SUFFIX}' (định dạng pid CJ, không phải làm tròn)")
    print(f"Điểm tính sẵn dùng giá nguồn CJ làm giá vốn: {config.CATALOG_SCORE_USES_SOURCE_COST}")
    print(f"Có cột tên tiếng Việt ({config.CATALOG_NAME_VI_FIELD}): {config.CATALOG_INCLUDE_NAME_VI}; "
          f"mô tả tiếng Việt ({config.CATALOG_DESCRIPTION_VI_FIELD}): {config.CATALOG_INCLUDE_DESCRIPTION_VI}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
