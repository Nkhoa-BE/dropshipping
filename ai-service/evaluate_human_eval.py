"""So điểm người chấm với điểm Research của hệ thống.
Chạy: python evaluate_human_eval.py      (sau khi đặt các phiếu .csv vào data/eval/human_ranking/ratings/)

Với mỗi người chấm: Spearman giữa điểm của họ và (a) điểm tổng của hệ thống, (b) riêng D, (c) riêng 1 - C.
Thêm điểm trung bình của mọi người chấm, và mức đồng ý giữa những người chấm với nhau.
Phiếu sai (thiếu mã, điểm ngoài thang...) bị bỏ và in lý do. Kết quả ghi vào data/eval/results/human_eval.json."""
import json
import sys
from datetime import datetime

import numpy as np

from src import config
from src.human_eval import compare_rater, inter_rater, read_ratings

MEASURES = {"điểm tổng": "overallScore", "chỉ D (nhu cầu thị trường)": config.COMPONENT_DEMAND,
            "chỉ 1 - C (ít cạnh tranh)": config.COMPONENT_COMPETITION}


def main():
    if not config.HUMAN_EVAL_KEY_PATH.exists():
        sys.exit("Chưa có đáp án, chạy python prepare_human_eval.py trước")
    key = json.loads(config.HUMAN_EVAL_KEY_PATH.read_text(encoding="utf-8"))["items"]
    files = sorted(config.HUMAN_EVAL_RATINGS_DIR.glob("*.csv")) if config.HUMAN_EVAL_RATINGS_DIR.exists() else []
    if not files:
        sys.exit(f"Chưa có phiếu chấm nào trong {config.HUMAN_EVAL_RATINGS_DIR}")

    all_ratings, rejected = {}, {}
    for path in files:
        ratings, problems = read_ratings(path, set(key))
        if problems:
            rejected[path.stem] = problems
            print(f"BỎ phiếu {path.name}: " + "; ".join(problems[:5]))
        else:
            all_ratings[path.stem] = ratings
    if not all_ratings:
        sys.exit("Không có phiếu hợp lệ")

    per_rater = {name: compare_rater(r, key, MEASURES) for name, r in all_ratings.items()}
    mean = {c: float(np.mean([r[c] for r in all_ratings.values()])) for c in key}
    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"), "items": len(key),
              "raters": len(all_ratings), "rejected": rejected, "perRater": per_rater,
              "meanOfRaters": compare_rater(mean, key, MEASURES), "interRaterSpearman": inter_rater(all_ratings)}

    print(f"\n{len(all_ratings)} người chấm hợp lệ, {len(key)} sản phẩm. Spearman (p-value):")
    for name, result in [*per_rater.items(), ("TRUNG BÌNH người chấm", report["meanOfRaters"])]:
        cells = "  ".join(f"{label}: {v['spearman']} ({v['pValue']})" for label, v in result.items())
        print(f"  {name:24s} {cells}")
    print(f"  Đồng ý giữa người chấm với nhau (Spearman trung bình từng cặp): {report['interRaterSpearman']}")

    config.HUMAN_EVAL_RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.HUMAN_EVAL_RESULT_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"\nĐã ghi {config.HUMAN_EVAL_RESULT_PATH}")


if __name__ == "__main__":
    main()
