"""Đánh giá điểm Research bằng người chấm: chọn sản phẩm, đọc phiếu chấm, so với điểm hệ thống.
Không gọi mạng, không nạp model: dùng được trong kiểm thử với dữ liệu giả."""
import csv

import numpy as np

from src import config
from src.score_evaluation import spearman

CSV_FIELDS = ("ma", "ten", "diem")      # mã sản phẩm, tên (để người chấm dễ nhìn), điểm người chấm điền


def pick_spread(scores, count):
    """Vị trí của count sản phẩm rải đều theo thứ hạng điểm (cao nhất, thấp nhất và các mức ở giữa),
    để người chấm gặp đủ sản phẩm tốt, trung bình và kém thay vì toàn sản phẩm điểm gần nhau."""
    order = np.argsort(-np.asarray(scores), kind="stable")
    count = min(count, len(order))
    picks = np.linspace(0, len(order) - 1, count).round().astype(int)
    return order[picks].tolist()


def shuffled(items, seed):
    """Xáo trộn cố định theo seed: người chấm không đoán được điểm từ thứ tự, và chạy lại ra đúng thứ tự cũ."""
    rng = np.random.default_rng(seed)
    return [items[i] for i in rng.permutation(len(items))]


def make_codes(count):
    width = len(str(count))
    return [f"{config.HUMAN_EVAL_CODE_PREFIX}{i:0{width}d}" for i in range(1, count + 1)]


def write_template(path, rows):
    """rows: danh sách (mã, tên). Cột điểm để trống cho người chấm điền."""
    with open(path, "w", encoding=config.HUMAN_EVAL_CSV_ENCODING, newline="") as f:
        writer = csv.writer(f)
        writer.writerow(CSV_FIELDS)
        for code, name in rows:
            writer.writerow([code, name, ""])


def read_ratings(path, codes):
    """Đọc một phiếu chấm. Trả về ({mã: điểm}, danh sách lỗi). Lỗi: thiếu cột, mã lạ, mã trùng, thiếu mã,
    điểm không phải số nguyên trong thang HUMAN_EVAL_SCALE. Có lỗi thì không dùng phiếu này."""
    low, high = config.HUMAN_EVAL_SCALE
    ratings, problems, seen = {}, [], set()
    with open(path, encoding=config.HUMAN_EVAL_CSV_ENCODING, newline="") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames or not {"ma", "diem"} <= {h.strip() for h in reader.fieldnames}:
            return {}, [f"cần có cột 'ma' và 'diem', đang có {reader.fieldnames}"]
        for line, row in enumerate(reader, start=2):
            row = {k.strip(): (v or "").strip() for k, v in row.items() if k}
            code, raw = row.get("ma", ""), row.get("diem", "")
            if code not in codes:
                problems.append(f"dòng {line}: mã {code!r} không có trong phiếu")
                continue
            if code in seen:
                problems.append(f"dòng {line}: mã {code} bị chấm hai lần")
            elif not raw.isdigit() or not low <= int(raw) <= high:
                problems.append(f"dòng {line}: điểm {raw!r} của {code} phải là số nguyên {low}..{high}")
            else:
                ratings[code] = int(raw)
            seen.add(code)
    missing = [c for c in sorted(codes) if c not in seen]
    if missing:
        problems.append(f"chưa chấm: {', '.join(missing)}")
    return ratings, problems


def compare_rater(ratings, key, measures):
    """Spearman giữa điểm một người chấm và từng thước đo của hệ thống (measures: tên -> khóa trong đáp án)."""
    codes = sorted(key)
    human = [ratings[c] for c in codes]
    out = {}
    for label, field in measures.items():
        rho, p_value = spearman(human, [key[c][field] for c in codes])
        out[label] = {"spearman": None if rho is None else round(rho, config.EVAL_DECIMALS),
                      "pValue": None if p_value is None else round(p_value, config.EVAL_DECIMALS)}
    return out


def inter_rater(all_ratings):
    """Spearman trung bình giữa từng cặp người chấm: người với người đồng ý tới đâu (trần hợp lý cho hệ thống)."""
    names = sorted(all_ratings)
    if len(names) < 2:
        return None
    codes = sorted(all_ratings[names[0]])
    pairs = []
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            rho, _ = spearman([all_ratings[a][c] for c in codes], [all_ratings[b][c] for c in codes])
            if rho is not None:
                pairs.append(rho)
    return round(float(np.mean(pairs)), config.EVAL_DECIMALS) if pairs else None
