"""Chạy bộ luật Compliance seed trên tên và mô tả tiếng Việt của mọi sản phẩm Kho (data/seed/catalog_products.json),
xuất mỗi cảnh báo thành một dòng CSV để người gắn nhãn đúng/sai (mở được bằng Excel). Không gọi Gemini.
Chỉ đo được BÁO NHẦM (độ chính xác của cảnh báo); không đo được bỏ sót vì không ai gắn nhãn các sản phẩm không bị báo.
Lưu ý: tên và mô tả tiếng Việt là bản dịch máy từ dữ liệu CJ tiếng Anh, không phải tin đăng do người bán Việt viết.

Chạy: python scan_catalog_compliance.py           ->  quét, ghi CSV (cột 'nhan' để trống) và file tóm tắt
      python scan_catalog_compliance.py --score   ->  đọc CSV đã gắn nhãn, tính độ chính xác, ghi vào file tóm tắt
Quét lại sẽ KHÔNG ghi đè CSV đã có nhãn."""
import csv
import json
import sys
from collections import Counter
from datetime import datetime

from src import config
from src.compliance_checker import check_content
from src.compliance_fixer import sentence_bounds
from src.content_compliance_check import seed_rules

COLUMNS = ["stt", "referenceId", "danhMuc", "tenSanPham", "maLuat", "mucDo", "truong", "cumBiBat", "nguCanh", "nhan", "ghiChu"]


def read_rows():
    """Đọc CSV đã ghi. Excel có thể lưu lại với dấu ';' nên đoán dấu phân cách theo dòng tiêu đề."""
    with config.CATALOG_COMPLIANCE_CSV_PATH.open(encoding="utf-8-sig", newline="") as f:
        header = f.readline()
        f.seek(0)
        return list(csv.DictReader(f, delimiter=";" if header.count(";") > header.count(",") else ","))


def scan():
    rules = seed_rules()
    severity = {r["ruleCode"]: r["severity"] for r in rules}
    catalog = json.loads(config.CATALOG_SEED_PATH.read_text(encoding="utf-8"))
    rows, flagged = [], set()
    for number, product in enumerate(catalog, start=1):
        text = {"title": product[config.CATALOG_NAME_VI_FIELD], "description": product[config.CATALOG_DESCRIPTION_VI_FIELD]}
        for w in check_content({"contentId": number, "rules": rules, **text})["warningDetails"]:
            value = text[w["field"]]
            left, right = sentence_bounds(value, w["start"], w["end"]) if w["field"] == "description" else (0, len(value))
            flagged.add(product["referenceId"])
            rows.append({"stt": len(rows) + 1, "referenceId": product["referenceId"], "danhMuc": product["category"],
                         "tenSanPham": text["title"], "maLuat": w["ruleCode"], "mucDo": severity[w["ruleCode"]],
                         "truong": w["field"], "cumBiBat": w["matched"], "nguCanh": value[left:right].strip(),
                         "nhan": "", "ghiChu": ""})
    summary = {"scannedAt": datetime.now().astimezone().isoformat(timespec="seconds"), "products": len(catalog),
               "rules": len(rules), "productsWithWarnings": len(flagged), "warnings": len(rows),
               "byRule": dict(Counter(r["maLuat"] for r in rows).most_common()),
               "textSource": "nameVi và descriptionVi của Kho (bản dịch máy từ dữ liệu CJ tiếng Anh)"}
    return rows, summary


def precision(rows):
    """Độ chính xác của cảnh báo theo nhãn người gắn; dòng chưa gắn hoặc nhãn lạ được đếm riêng."""
    yes, no = config.CATALOG_COMPLIANCE_LABEL_TRUE, config.CATALOG_COMPLIANCE_LABEL_FALSE

    def count(part):
        labels = [r["nhan"].strip().lower() for r in part]
        right, wrong = labels.count(yes), labels.count(no)
        return {"warnings": len(part), "correct": right, "falseAlarm": wrong, "unlabeled": len(part) - right - wrong,
                "precision": round(right / (right + wrong), 3) if right + wrong else None}

    rules = sorted({r["maLuat"] for r in rows})
    return {"all": count(rows), "byRule": {code: count([r for r in rows if r["maLuat"] == code]) for code in rules}}


def write_summary(summary):
    config.CATALOG_COMPLIANCE_SUMMARY_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.CATALOG_COMPLIANCE_SUMMARY_PATH.write_text(
        json.dumps(summary, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=config.JSON_INDENT))
    print(f"Đã ghi {config.CATALOG_COMPLIANCE_SUMMARY_PATH}")


def main():
    if sys.argv[1:] == ["--score"]:
        summary = json.loads(config.CATALOG_COMPLIANCE_SUMMARY_PATH.read_text(encoding="utf-8"))
        summary["labeled"] = precision(read_rows())
        write_summary(summary)
        return
    if sys.argv[1:]:
        sys.exit(f"Tham số không hợp lệ: {sys.argv[1:]}. Chỉ nhận --score, hoặc không có tham số để quét.")
    if config.CATALOG_COMPLIANCE_CSV_PATH.exists() and any(r["nhan"].strip() for r in read_rows()):
        sys.exit(f"{config.CATALOG_COMPLIANCE_CSV_PATH.name} đã có nhãn, không ghi đè. Đổi tên file đó nếu muốn quét lại.")
    rows, summary = scan()
    config.CATALOG_COMPLIANCE_CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    with config.CATALOG_COMPLIANCE_CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:   # BOM để Excel đọc đúng dấu
        writer = csv.DictWriter(f, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    print(f"Đã ghi {config.CATALOG_COMPLIANCE_CSV_PATH} ({len(rows)} dòng)")
    write_summary(summary)


if __name__ == "__main__":
    main()
