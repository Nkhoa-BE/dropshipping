"""Chạy thử Compliance Checker bằng chữ do chính bạn gõ.

Cách dùng (từ thư mục ai-service):
    python demo_compliance.py                       -> hỏi tiêu đề và mô tả, rồi in kết quả
    python demo_compliance.py "tiêu đề" "mô tả"     -> kiểm tra luôn hai đoạn đó
    python demo_compliance.py --examples            -> chạy 4 ví dụ có sẵn
    thêm --json để xem response đúng định dạng của Contract V2.2
"""
import json
import sys
import unicodedata

from src.compliance_checker import ComplianceInputError, check_content
from src.compliance_export import to_contract_rules
from src.compliance_loader import load_rules

OPEN, CLOSE = "【", "】"

EXAMPLES = [
    ("Ví dụ 1: có hotline và số điện thoại", "Nhẫn bạc", "Nhẫn bạc đẹp. Gọi hotline 0912 345 678 để mua."),
    ("Ví dụ 2: link và Zalo trong tiêu đề", "Nhẫn bạc, nhắn zalo nhé", "Xem thêm tại https://shop.vn hoặc quét mã QR."),
    ("Ví dụ 3: chữ gõ kiểu rời dấu (NFD) vẫn bắt đúng vị trí",
     unicodedata.normalize("NFD", "Nhẫn bạc"), unicodedata.normalize("NFD", "Liên hệ hotline để được tư vấn nhé.")),
    ("Ví dụ 4: nội dung sạch", "Nhẫn bạc", "Nhẫn làm từ bạc. Bộ sản phẩm gồm một chiếc nhẫn."),
]


def highlight(text, warnings, field):
    """Bọc các đoạn bị cảnh báo bằng 【 】, dùng chính start/end trong kết quả."""
    spans = sorted({(w["start"], w["end"]) for w in warnings if w["field"] == field})
    out, pos = [], 0
    for s, e in spans:
        if s < pos:                      # bỏ đoạn chồng lên đoạn trước
            continue
        out += [text[pos:s], OPEN, text[s:e], CLOSE]
        pos = e
    return "".join(out) + text[pos:]


def run(label, title, description, rules, as_json):
    request = {"contentId": 1, "title": title, "description": description,
               "keywords": [], "hashtags": [], "rules": rules}
    print("=" * 70)
    print(label)
    print("  Tiêu đề :", title)
    print("  Mô tả   :", description)
    try:
        resp = check_content(request)
    except ComplianceInputError as e:
        print("  LỖI:", e)
        return
    print(f"\n  KẾT QUẢ: {resp['status']}  ({len(resp['warningDetails'])} cảnh báo)")
    for w in resp["warningDetails"]:
        ok = (title if w["field"] == "title" else description)[w["start"]:w["end"]] == w["matched"]
        print(f"   - {w['ruleCode']:22} {w['field']:11} vị trí {w['start']:>3}..{w['end']:<3} bắt: {w['matched']!r}"
              f"   [{'đối chiếu đúng' if ok else 'LỆCH VỊ TRÍ'}]")
    if resp["warningDetails"]:
        print("\n  Tiêu đề đã tô :", highlight(title, resp["warningDetails"], "title"))
        print("  Mô tả đã tô   :", highlight(description, resp["warningDetails"], "description"))
        print("  Lý do         :", resp["warningDetails"][0]["message"])
    if as_json:
        print("\n  JSON theo Contract V2.2:")
        print(json.dumps(resp, ensure_ascii=False, indent=2))


def main():
    args = [a for a in sys.argv[1:] if a != "--json"]
    as_json = "--json" in sys.argv

    data = load_rules()
    rules = [{k: v for k, v in c.items() if k != "legalReference"}
             for ru in data["rules"] for c in to_contract_rules(ru)]
    print(f"Đã nạp {len(rules)} quy tắc từ YAML: {[r['ruleCode'] for r in rules]}\n")

    if args == ["--examples"]:
        for label, title, desc in EXAMPLES:
            run(label, title, desc, rules, as_json)
    elif len(args) == 2:
        run("Văn bản bạn nhập", args[0], args[1], rules, as_json)
    else:
        title = input("Nhập tiêu đề: ")
        description = input("Nhập mô tả  : ")
        run("Văn bản bạn nhập", title, description, rules, as_json)


if __name__ == "__main__":
    main()
