"""Đo Content Assistant cho báo cáo Chương 4: ~20 sản phẩm (data/eval/content_eval_products.json), mỗi sản phẩm chạy đúng
đường xử lý của POST /content/generate (kiểm request, chặn sản phẩm cấm, Gemini + kiểm tra + sinh lại tối đa
CONTENT_MAX_ATTEMPTS lần, model chính rồi model dự phòng như khi chạy thật).
Đếm: tỷ lệ đạt ngay lần đầu, số lần sinh lại, thời gian, lỗi hay gặp (qua MỌI lần thử, không chỉ lần cuối).
GỌI GEMINI THẬT, giãn cách CONTENT_EVAL_GAP_SECONDS nhân số lần gọi để không vượt 15 yêu cầu/phút.
Chạy: python evaluate_content.py             ->  data/eval/results/content_eval_run{n}.json (số n tiếp theo, không ghi đè)
      python evaluate_content.py --combine   ->  data/eval/results/content_eval_combined.json (gộp mọi lần, không gọi Gemini)
Tham số khác hai dạng trên thì script dừng, để gõ nhầm không thành một lượt đo thật."""
import json
import re
import statistics
import sys
import time
from collections import Counter
from datetime import datetime

from src import config
from src import content_generator as g
from src.content_service import ContentInputError, parse_request
from src.product_guard import ProductProhibitedError, ensure_product_allowed


def load_requests():
    """Dựng request /content/generate cho từng mẫu: sản phẩm Kho lấy nameVi, category, descriptionVi theo referenceId."""
    cases = json.loads(config.CONTENT_EVAL_CASES_PATH.read_text(encoding="utf-8"))
    catalog = {p["referenceId"]: p for p in json.loads(config.CATALOG_SEED_PATH.read_text(encoding="utf-8"))}
    out = []
    for i, case in enumerate(cases["catalog"] + cases["manual"], start=1):
        if "referenceId" in case:
            p = catalog[case["referenceId"]]
            request = {"name": p[config.CATALOG_NAME_VI_FIELD], "category": p["category"],
                       "description": p[config.CATALOG_DESCRIPTION_VI_FIELD]}
            source, label = "catalog", p["category"]
        else:
            request, source, label = dict(case["request"]), "manual", case["label"]
        out.append({"id": case["id"], "source": source, "label": label,
                    "request": {"productId": i, **request, "contentType": config.CONTENT_TYPE_DEFAULT}})
    return out


def group_of(message):
    for name, pattern in config.CONTENT_EVAL_ERROR_GROUPS:
        if re.search(pattern, message):
            return name
    return config.CONTENT_EVAL_OTHER_GROUP


def rule_code_of(message):
    m = re.search(r"vi phạm luật (\S+?):", message)
    return m.group(1) if m else None


class ModelRecorder:
    """Bọc content_generator.call_model để biết model nào đã trả lời và model nào lỗi (call_gemini tự chuyển sang model
    dự phòng; thời gian chờ model lỗi, ví dụ 504 sau LLM_TIMEOUT_SECONDS, vẫn tính vào thời gian của sản phẩm)."""

    def __init__(self):
        self.original = g.call_model
        self.models = []
        self.failed = []

    def __call__(self, client, model, *args, **kwargs):
        started = time.monotonic()
        try:
            response = self.original(client, model, *args, **kwargs)
        except Exception as e:
            self.failed.append({"model": model, "seconds": round(time.monotonic() - started, 1),
                                "error": f"{type(e).__name__}: {str(e)[:120]}"})
            raise
        self.models.append(model)
        return response


def run_one(case, recorder):
    recorder.models, recorder.failed = [], []
    trace = []
    started = time.monotonic()
    outcome, error, result, product = "ok", None, None, None
    try:
        product = parse_request(case["request"])
        ensure_product_allowed(product)
        result = g.generate_validated(product, trace)
        if result["errors"] or not result["content"]:
            outcome, error = "failed_validation", "; ".join(result["errors"])     # API trả 502
    except ProductProhibitedError as e:
        outcome, error = "prohibited", str(e)                                      # API trả 422
    except ContentInputError as e:
        outcome, error = "bad_request", str(e)
    except g.LLMUnavailableError as e:
        outcome, error = "llm_unavailable", str(e)[:300]                           # API trả 503
    seconds = round(time.monotonic() - started, 1)
    content = result["content"] if result and outcome == "ok" else None
    return {
        "id": case["id"], "source": case["source"], "label": case["label"], "name": case["request"]["name"],
        "outcome": outcome, "attempts": len(trace), "seconds": seconds, "modelsAnswered": list(recorder.models),
        "modelCallsFailed": list(recorder.failed),
        "finalWarnings": result["warnings"] if result and outcome == "ok" else [],
        "trace": trace, "error": error,
        "output": None if content is None else {
            "title": content["title"], "descriptionChars": len(content["description"]),
            "keywords": content["keywords"], "hashtags": content["hashtags"], "missingInfo": content["missing_info"]},
    }


def stats(values):
    if not values:
        return None
    return {"mean": round(statistics.mean(values), 1), "median": round(statistics.median(values), 1),
            "min": min(values), "max": max(values)}


def summarize(runs):
    ok = [r for r in runs if r["outcome"] == "ok"]
    answered = [r for r in runs if r["attempts"] > 0]
    error_groups, error_products, rule_codes, warning_groups = Counter(), Counter(), Counter(), Counter()
    for r in runs:
        groups_here = set()
        for step in r["trace"]:
            for message in step["errors"]:
                group = group_of(message)
                error_groups[group] += 1
                groups_here.add(group)
                if rule_code_of(message):
                    rule_codes[rule_code_of(message)] += 1
        error_products.update(groups_here)
        warning_groups.update({group_of(m) for m in r["finalWarnings"]})
    first = [r for r in ok if r["attempts"] == 1]
    regenerations = [r["attempts"] - 1 for r in answered]
    return {
        "products": len(runs),
        "ok": len(ok),
        "okRate": round(len(ok) / len(runs), 3),
        "passedFirstAttempt": len(first),
        "passedFirstAttemptRate": round(len(first) / len(runs), 3),
        "attemptsDistributionOk": {str(k): v for k, v in sorted(Counter(r["attempts"] for r in ok).items())},
        "regenerationsTotal": sum(regenerations),
        "regenerationsPerProductMean": round(statistics.mean(regenerations), 2) if regenerations else None,
        "okWithFinalWarnings": sum(1 for r in ok if r["finalWarnings"]),
        "outcomes": dict(Counter(r["outcome"] for r in runs)),
        "secondsAll": stats([r["seconds"] for r in runs]),
        "secondsOk": stats([r["seconds"] for r in ok]),
        "secondsOkFirstAttempt": stats([r["seconds"] for r in first]),
        "modelsAnswered": dict(Counter(m for r in runs for m in r["modelsAnswered"])),
        "modelCallsFailed": dict(Counter(f["model"] for r in runs for f in r.get("modelCallsFailed", []))),
        "productsWithFailover": sum(1 for r in runs if r.get("modelCallsFailed")),
        "errorGroups": [{"group": k, "occurrences": v, "products": error_products[k]} for k, v in error_groups.most_common()],
        "complianceRuleCodes": dict(rule_codes.most_common()),
        "finalWarningGroups": dict(warning_groups.most_common()),
        "missingInfoProducts": sum(1 for r in ok if r["output"]["missingInfo"]),
    }


def run_files():
    """{n: đường dẫn} của các lần chạy đã lưu, theo thứ tự n."""
    prefix, suffix = config.CONTENT_EVAL_RUN_FILE.split("{n}")
    found = {}
    for path in config.CONTENT_EVAL_RESULT_DIR.glob(f"{prefix}*{suffix}"):
        number = path.name[len(prefix):-len(suffix)]
        if number.isdigit():
            found[int(number)] = path
    return dict(sorted(found.items()))


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"Đã ghi {path}")


def combine():
    """Gộp mọi lần chạy đã lưu thành một bộ số liệu (số dùng cho báo cáo)."""
    reports = {n: json.loads(p.read_text(encoding="utf-8")) for n, p in run_files().items()}
    every = [r for report in reports.values() for r in report["runs"]]
    warned = [r for r in every if r["finalWarnings"]]
    short_group = group_of("description ngắn")
    short = [r["output"]["descriptionChars"] for r in warned if any(group_of(m) == short_group for m in r["finalWarnings"])]
    return {
        "runs": [{"run": n, "measuredAt": rep["measuredAt"], "products": rep["summary"]["products"], "ok": rep["summary"]["ok"],
                  "passedFirstAttempt": rep["summary"]["passedFirstAttempt"],
                  "regenerations": rep["summary"]["regenerationsTotal"], "secondsMedian": rep["summary"]["secondsAll"]["median"],
                  "recordsFailedModelCalls": "modelCallsFailed" in rep["runs"][0]} for n, rep in reports.items()],
        "combined": summarize(every),
        "finalWarnings": {
            "resultsWithWarnings": len(warned),
            "messagesByGroup": dict(Counter(group_of(m) for r in warned for m in r["finalWarnings"]).most_common()),
            "shortDescription": {"count": len(short),
                                 "configuredMinChars": config.CONTENT_LIMITS[config.CONTENT_PLATFORM]["description_min"],
                                 "chars": stats(short)},
            "meaning": "Nội dung đã qua mọi kiểm tra bắt buộc và được trả cho Backend (HTTP 200) nhưng còn một điểm chưa đạt "
                       "mức mong muốn. Mô tả ngắn hơn mức tối thiểu nhóm tự đặt trong cấu hình (không phải giới hạn của "
                       "Contract): chỉ cảnh báo, không sinh lại, vì dữ liệu sản phẩm ít mà ép viết dài thì model phải bịa "
                       "thông tin (prompt yêu cầu viết ngắn hơn chứ không thêm). Lỗi mềm (tính từ không có trong dữ liệu, "
                       "luật Compliance mức WARNING) làm sinh lại, chỉ được chấp nhận kèm cảnh báo khi đó là lần thử cuối, "
                       "để người dùng vẫn nhận được nội dung thay vì lỗi 502. Cảnh báo không được gửi sang Backend.",
        },
    }


def main():
    if sys.argv[1:] == ["--combine"]:
        report = combine()
        print(json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT))
        save(config.CONTENT_EVAL_RESULT_DIR / config.CONTENT_EVAL_COMBINED_FILE, report)
        return
    if sys.argv[1:]:
        sys.exit(f"Tham số không hợp lệ: {sys.argv[1:]}. Chỉ nhận --combine, hoặc không có tham số để đo thật.")
    cases = load_requests()
    recorder = ModelRecorder()
    g.call_model = recorder
    runs = []
    try:
        for case in cases:
            run = run_one(case, recorder)
            runs.append(run)
            errs = sum(len(s["errors"]) for s in run["trace"])
            print(f"{run['id']} | {run['outcome']:<17} | {run['attempts']} lần thử | {run['seconds']:>5} giây | "
                  f"lỗi qua các lần: {errs} | {','.join(run['modelsAnswered'])} | {run['name'][:45]}")
            time.sleep(config.CONTENT_EVAL_GAP_SECONDS * max(1, len(recorder.models) + len(recorder.failed)))
    finally:
        g.call_model = recorder.original
    report = {
        "measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"),
        "setup": {"cases": str(config.CONTENT_EVAL_CASES_PATH.relative_to(config.BASE_DIR)).replace("\\", "/"),
                  "maxAttempts": config.CONTENT_MAX_ATTEMPTS, "budgetSeconds": config.CONTENT_TOTAL_BUDGET_SECONDS,
                  "models": [config.LLM_MODEL, config.LLM_FALLBACK_MODEL], "temperature": config.CONTENT_TEMPERATURE,
                  "platform": config.CONTENT_PLATFORM},
        "definitions": {
            "ok": "trả nội dung cho Backend (HTTP 200); lần thử cuối được chấp nhận lỗi mềm (WARNING, từ không có nguồn) dưới dạng cảnh báo",
            "passedFirstAttempt": "lần gọi Gemini đầu tiên đã qua mọi kiểm tra, không phải sinh lại",
            "regenerations": "số lần phải gọi Gemini lại = số lần thử - 1 (tính cả sản phẩm cuối cùng thất bại)",
            "errorGroups": "đếm mọi lỗi của mọi lần thử; products = số sản phẩm gặp nhóm lỗi đó ít nhất một lần",
            "seconds": "thời gian cả request (mọi lần thử cộng lại), đo phía AI Service, chưa gồm mạng tới Backend",
        },
        "summary": summarize(runs),
        "runs": runs,
    }
    print(json.dumps(report["summary"], ensure_ascii=False, indent=config.JSON_INDENT))
    number = max(run_files(), default=0) + 1
    save(config.CONTENT_EVAL_RESULT_DIR / config.CONTENT_EVAL_RUN_FILE.format(n=number), report)


if __name__ == "__main__":
    main()
