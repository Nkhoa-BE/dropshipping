import json
import re

from src import config


def catalog_fields():
    """Các khóa của một dòng Kho: cột Contract A.12, thêm nameVi khi bật CATALOG_INCLUDE_NAME_VI và descriptionVi
    khi bật CATALOG_INCLUDE_DESCRIPTION_VI."""
    return (config.CATALOG_FIELDS + ((config.CATALOG_NAME_VI_FIELD,) if config.CATALOG_INCLUDE_NAME_VI else ())
            + ((config.CATALOG_DESCRIPTION_VI_FIELD,) if config.CATALOG_INCLUDE_DESCRIPTION_VI else ()))


def category_id_map(selected_categories):
    """{categoryId CJ: tên nhóm tiếng Việt} từ cj_selected_categories.json (trường group). Dùng cho 91 sản phẩm ngành khác:
    khớp theo categoryId vì CJ đổi cách ghi tên danh mục nên khớp theo tên bị sót 15/91 sản phẩm."""
    return {c["categoryId"]: c["group"] for c in selected_categories}


def catalog_category(product, category_map, id_map=None):
    """Tên danh mục tiếng Việt của một sản phẩm: ưu tiên theo categoryId (id_map), rồi theo đường dẫn danh mục (category_map)."""
    pid = str(product[config.PRODUCT_ID_FIELD])
    category_id = product.get(config.CATEGORY_ID_FIELD)
    if id_map and category_id in id_map:
        return id_map[category_id]
    path = product[config.CATEGORY_NAME_FIELD]
    if path not in category_map:
        raise KeyError(f"danh mục CJ chưa có trong bảng đổi tên tiếng Việt: {path!r}, categoryId {category_id!r} (sản phẩm {pid})")
    return category_map[path]


def load_excluded_pids(path=None):
    """{pid: lý do} các mã không đưa vào Kho (xem catalog_excluded_pids.json); file không có thì không loại mã nào."""
    path = path or config.CATALOG_EXCLUDED_PIDS_PATH
    if not path.exists():
        return {}
    return {str(pid): info["reason"] for pid, info in json.loads(path.read_text(encoding="utf-8"))["excluded"].items()}


def split_excluded(products, excluded):
    """(sản phẩm đưa vào Kho, [(pid, tên, lý do)] sản phẩm bị loại), giữ nguyên thứ tự."""
    kept, dropped = [], []
    for p in products:
        pid = str(p[config.PRODUCT_ID_FIELD])
        if pid in excluded:
            dropped.append((pid, p[config.NAME_FIELD], excluded[pid]))
        else:
            kept.append(p)
    return kept, dropped


def build_catalog(scorer, products, images, category_map, names_vi=None, descriptions_vi=None, category_ids=None):
    """Dựng các dòng của catalog_products.json (Contract V2.5 A.12) từ sản phẩm CJ đã làm sạch.
    Điểm tính bằng chính scorer.score của /research/score (công thức C.1), kèm referenceId để loại chính sản phẩm đó.
    pid giữ nguyên chuỗi như CJ trả về, không qua kiểu số. names_vi ({pid: tên Việt}) chỉ dùng khi bật CATALOG_INCLUDE_NAME_VI,
    descriptions_vi ({pid: mô tả Việt}) chỉ dùng khi bật CATALOG_INCLUDE_DESCRIPTION_VI.
    category_ids ({categoryId: tên nhóm}, xem category_id_map) được ưu tiên hơn category_map khi khớp."""
    entries = []
    for p in products:
        pid = str(p[config.PRODUCT_ID_FIELD])
        category = catalog_category(p, category_map, category_ids)
        cost, suggested = float(p[config.AVG_COST_KEY]), float(p[config.AVG_SUGGESTED_KEY])
        result = scorer.score({
            "productId": 0, "name": p[config.NAME_FIELD], "description": p[config.CLEAN_DESCRIPTION_KEY],
            "price": suggested, "cost": cost if config.CATALOG_SCORE_USES_SOURCE_COST else None,
            "referenceId": pid,
        })
        entries.append(dict(zip(config.CATALOG_FIELDS, (
            pid, p[config.NAME_FIELD], p[config.CLEAN_DESCRIPTION_KEY], category,
            round(cost, config.CATALOG_PRICE_DECIMALS), round(suggested, config.CATALOG_PRICE_DECIMALS),
            int(p[config.LISTED_NUM_FIELD]), result["overallScore"], result["competitivenessScore"],
            images.get(pid),
        ))))
        if config.CATALOG_INCLUDE_NAME_VI:
            entries[-1][config.CATALOG_NAME_VI_FIELD] = (names_vi or {}).get(pid)
        if config.CATALOG_INCLUDE_DESCRIPTION_VI:
            entries[-1][config.CATALOG_DESCRIPTION_VI_FIELD] = (descriptions_vi or {}).get(pid)
    return entries


def validate_catalog(entries):
    """Các điều kiện seeder của Backend từ chối cả file (Contract A.12). Trả danh sách lỗi; rỗng nghĩa là đạt.
    Đuôi '00' của pid KHÔNG tính là lỗi: pid CJ vốn thường kết thúc bằng 00 (xem catalog_pid_tail_report)."""
    problems = []
    seen = set()
    for n, e in enumerate(entries, start=1):
        where = f"dòng {n} ({e.get('referenceId')!r})"
        if set(e) != set(catalog_fields()):
            problems.append(f"{where}: khóa {sorted(e)} khác {sorted(catalog_fields())}")
            continue
        pid = e["referenceId"]
        if not isinstance(pid, str) or not re.fullmatch(r"\d+", pid):
            problems.append(f"{where}: referenceId phải là chuỗi chữ số")
        elif len(pid) != config.CATALOG_PID_LENGTH:
            problems.append(f"{where}: referenceId có {len(pid)} chữ số, cần {config.CATALOG_PID_LENGTH}")
        if pid in seen:
            problems.append(f"{where}: referenceId bị trùng")
        seen.add(pid)
        if not e["name"]:
            problems.append(f"{where}: name rỗng")
        for key in ("description", config.CATALOG_DESCRIPTION_VI_FIELD):
            if key in e and isinstance(e[key], str) and len(e[key]) > config.CATALOG_DESCRIPTION_MAX_CHARS:
                problems.append(f"{where}: {key} dài {len(e[key])} ký tự, tối đa {config.CATALOG_DESCRIPTION_MAX_CHARS}")
        if config.CATALOG_INCLUDE_NAME_VI and not (isinstance(e[config.CATALOG_NAME_VI_FIELD], str) and e[config.CATALOG_NAME_VI_FIELD]):
            problems.append(f"{where}: thiếu {config.CATALOG_NAME_VI_FIELD} (chạy python translate_names.py)")
        if config.CATALOG_INCLUDE_DESCRIPTION_VI and not (isinstance(e[config.CATALOG_DESCRIPTION_VI_FIELD], str)
                                                         and e[config.CATALOG_DESCRIPTION_VI_FIELD]):
            problems.append(f"{where}: thiếu {config.CATALOG_DESCRIPTION_VI_FIELD} (chạy python translate_descriptions.py)")
        if e["category"] not in config.CATALOG_ALLOWED_CATEGORIES:
            problems.append(f"{where}: category {e['category']!r} không thuộc {config.CATALOG_ALLOWED_CATEGORIES}")
        for key in ("sourceCostUsd", "suggestedPriceUsd"):
            if not isinstance(e[key], (int, float)) or e[key] <= 0:
                problems.append(f"{where}: {key} = {e[key]!r} phải > 0")
        if not isinstance(e["listedNum"], int) or isinstance(e["listedNum"], bool) or e["listedNum"] < 0:
            problems.append(f"{where}: listedNum = {e['listedNum']!r} phải là số nguyên >= 0")
        for key in ("overallScore", "competitivenessScore"):
            if not isinstance(e[key], (int, float)) or not 0 <= e[key] <= config.RESEARCH_SCORE_SCALE:
                problems.append(f"{where}: {key} = {e[key]!r} ngoài khoảng 0..{config.RESEARCH_SCORE_SCALE}")
        if not isinstance(e["imageUrl"], str) or not e["imageUrl"].startswith(config.CATALOG_IMAGE_URL_PREFIX):
            problems.append(f"{where}: imageUrl phải bắt đầu bằng {config.CATALOG_IMAGE_URL_PREFIX}, đang là {e['imageUrl']!r}")
    return problems


def catalog_pid_tail_report(entries):
    """(số pid kết thúc bằng '00', tổng số pid): để báo cho Backend biết đuôi này là định dạng của CJ."""
    ends = sum(1 for e in entries if str(e["referenceId"]).endswith(config.CATALOG_ZERO_SUFFIX))
    return ends, len(entries)
