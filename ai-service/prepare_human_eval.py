"""Chuẩn bị bộ chấm điểm bởi người cho công thức Research.
Chạy: python prepare_human_eval.py [--force]      (không gọi mạng; khoảng 30 giây vì nạp model embedding)

Chấm 140 sản phẩm tham chiếu đúng như cách xuất Kho, chọn HUMAN_EVAL_COUNT sản phẩm rải đều từ điểm cao tới thấp,
xáo thứ tự cố định, rồi ghi vào data/eval/human_ranking/:
  phieu_cham.html          GỬI người chấm: ảnh, tên tiếng Việt, tên gốc, danh mục, giá nhập. Không có điểm hệ thống.
  mau_cham_diem.csv        GỬI người chấm: điền cột diem (thang HUMAN_EVAL_SCALE), lưu tên riêng, gửi lại.
  dap_an_he_thong.json     KHÔNG GỬI: điểm và thành phần của hệ thống cho từng mã.
Phiếu nhận về đặt vào data/eval/human_ranking/ratings/ rồi chạy: python evaluate_human_eval.py
Đã có phiếu trong ratings/ thì không ghi đè (đổi bộ sản phẩm sẽ làm phiếu cũ vô nghĩa), trừ khi thêm --force."""
import argparse
import html
import json
import sys
from datetime import datetime

from src import config
from src.catalog_images import load_images
from src.data_loader import load_reference_products
from src.human_eval import make_codes, pick_spread, shuffled, write_template
from src.name_translator import load_names_vi
from src.research_scorer import ResearchScorer
from src.score_evaluation import COMPONENT_ORDER, component_matrix, weighted


def card(code, product, name_vi, image):
    category = product[config.CATEGORY_NAME_FIELD].split(">")[-1].strip()
    cost_vnd = f"{int(float(product[config.AVG_COST_VND_KEY])):,}".replace(",", ".")
    img = f'<img src="{html.escape(image)}" alt="" loading="lazy">' if image else ""
    return (f'<div class="item">{img}<div class="code">{code}</div>'
            f'<div class="name">{html.escape(name_vi)}</div>'
            f'<div class="en">{html.escape(product[config.NAME_FIELD])}</div>'
            f'<div class="meta">Danh mục: {html.escape(category)} · Giá nhập: {cost_vnd} ₫</div></div>')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--force", action="store_true", help="ghi đè dù đã có phiếu chấm trong ratings/")
    args = parser.parse_args()
    existing = list(config.HUMAN_EVAL_RATINGS_DIR.glob("*.csv")) if config.HUMAN_EVAL_RATINGS_DIR.exists() else []
    if existing and not args.force:
        sys.exit(f"Đã có {len(existing)} phiếu trong {config.HUMAN_EVAL_RATINGS_DIR}: không tạo lại bộ sản phẩm (thêm --force nếu chắc chắn)")

    products = load_reference_products(config.REFERENCE_PRODUCT_PATHS)
    names_vi, images = load_names_vi(), load_images()
    missing = [str(p[config.PRODUCT_ID_FIELD]) for p in products if str(p[config.PRODUCT_ID_FIELD]) not in names_vi]
    if missing:
        sys.exit(f"{len(missing)} sản phẩm chưa có tên tiếng Việt, chạy python translate_names.py trước")

    matrix = component_matrix(ResearchScorer.load(), products)
    overall = weighted(matrix, config.SCORE_WEIGHTS) * config.RESEARCH_SCORE_SCALE
    picks = shuffled(pick_spread(overall, config.HUMAN_EVAL_COUNT), config.HUMAN_EVAL_SEED)
    codes = make_codes(len(picks))

    key, cards, rows = {}, [], []
    for code, i in zip(codes, picks):
        product = products[i]
        pid = str(product[config.PRODUCT_ID_FIELD])
        key[code] = {"pid": pid, "nameVi": names_vi[pid], "overallScore": round(float(overall[i]), 2),
                     **{name: round(float(v), config.EVAL_DECIMALS) for name, v in zip(COMPONENT_ORDER, matrix[i])}}
        cards.append(card(code, product, names_vi[pid], images.get(pid)))
        rows.append((code, names_vi[pid]))

    config.HUMAN_EVAL_DIR.mkdir(parents=True, exist_ok=True)
    config.HUMAN_EVAL_RATINGS_DIR.mkdir(parents=True, exist_ok=True)
    low, high = config.HUMAN_EVAL_SCALE
    page = (config.HUMAN_EVAL_PAGE_TEMPLATE_PATH.read_text(encoding="utf-8")
            .replace("{count}", str(len(codes))).replace("{items}", "\n".join(cards))
            .replace("{scale_min}", str(low)).replace("{scale_max}", str(high)))
    config.HUMAN_EVAL_SHEET_PATH.write_text(page, encoding="utf-8")
    write_template(config.HUMAN_EVAL_TEMPLATE_PATH, sorted(rows))
    config.HUMAN_EVAL_KEY_PATH.write_text(json.dumps(
        {"createdAt": datetime.now().astimezone().isoformat(timespec="seconds"), "seed": config.HUMAN_EVAL_SEED,
         "baseWeights": config.SCORE_WEIGHTS, "catalogScoreUsesSourceCost": config.CATALOG_SCORE_USES_SOURCE_COST,
         "items": key}, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")

    scores = sorted(v["overallScore"] for v in key.values())
    print(f"Đã chọn {len(codes)} sản phẩm, điểm hệ thống từ {scores[0]} tới {scores[-1]}")
    print(f"GỬI người chấm: {config.HUMAN_EVAL_SHEET_PATH.name} và {config.HUMAN_EVAL_TEMPLATE_PATH.name}")
    print(f"KHÔNG GỬI: {config.HUMAN_EVAL_KEY_PATH.name}")


if __name__ == "__main__":
    main()
