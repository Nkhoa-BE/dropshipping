"""Đo Compliance cho báo cáo Chương 4 trên bộ câu mẫu có nhãn do người quyết (data/eval/compliance_eval_cases.json).
Phần 1 (không gọi Gemini): chạy bộ luật seed như POST /compliance/check, so với nhãn: đúng / báo nhầm / bỏ sót,
  theo từng mẫu (có vi phạm hay không) và theo từng nhóm vi phạm.
Phần 2 (GỌI GEMINI THẬT): mẫu nào có cảnh báo thì gọi như POST /compliance/suggest, áp mọi câu sửa (như nút "Áp dụng"
  của Frontend, phần tử từ khóa/hashtag rỗng thì xóa), kiểm lại bằng bộ luật: đếm số mẫu ra SAFE.
Chỉ chạy khi labelStatus của bộ mẫu là COMPLIANCE_EVAL_APPROVED_STATUS (nhãn đã chốt).
Chạy: python evaluate_compliance.py [--skip-suggest]  ->  data/eval/results/compliance_eval.json"""
import json
import re
import statistics
import sys
import time
from collections import Counter
from datetime import datetime

from src import config
from src import compliance_fixer as fx
from src import content_generator as g
from src.compliance_checker import check_content
from src.content_compliance_check import seed_rules

LIST_FIELDS = ("keywords", "hashtags")


def group_of(rule_code):
    return re.sub(config.COMPLIANCE_EVAL_GROUP_PATTERN, "", rule_code)


def load_cases():
    data = json.loads(config.COMPLIANCE_EVAL_CASES_PATH.read_text(encoding="utf-8"))
    if data.get("labelStatus") != config.COMPLIANCE_EVAL_APPROVED_STATUS:
        sys.exit(f"Nhãn chưa chốt (labelStatus = {data.get('labelStatus')!r}). Duyệt nhãn rồi đổi labelStatus thành "
                 f"{config.COMPLIANCE_EVAL_APPROVED_STATUS!r} mới chạy, để kết quả không ảnh hưởng tới nhãn.")
    known = {group_of(r["ruleCode"]) for r in seed_rules()}
    for case in data["cases"]:
        unknown = set(case["expected"]) - known
        if unknown:
            sys.exit(f"{case['id']}: nhóm {sorted(unknown)} không có trong bộ luật (tên nhóm có: {sorted(known)})")
    return data["cases"]


def request_of(case, index):
    text = case["text"]
    return {"contentId": index, "title": text["title"], "description": text.get("description", ""),
            **{f: list(text.get(f, [])) for f in LIST_FIELDS}}


def relative(path):
    return path.relative_to(config.BASE_DIR).as_posix() if path.is_relative_to(config.BASE_DIR) else str(path)


def ratio(a, b):
    return round(a / b, 3) if b else None


def prf(tp, fp, fn):
    p, r = ratio(tp, tp + fp), ratio(tp, tp + fn)
    f1 = round(2 * p * r / (p + r), 3) if p and r else None
    return {"tp": tp, "fp": fp, "fn": fn, "precision": p, "recall": r, "f1": f1}


def detect(cases, rules):
    runs = []
    for i, case in enumerate(cases, start=1):
        result = check_content({**request_of(case, i), "rules": rules})
        predicted = sorted({group_of(w["ruleCode"]) for w in result["warningDetails"]})
        expected = sorted(set(case["expected"]))
        runs.append({"id": case["id"], "kind": case["kind"], "expected": expected, "predicted": predicted,
                     "status": result["status"],
                     "correct": sorted(set(expected) & set(predicted)),
                     "falseAlarm": sorted(set(predicted) - set(expected)),
                     "missed": sorted(set(expected) - set(predicted)),
                     "warnings": [{"ruleCode": w["ruleCode"], "field": w["field"], "matched": w["matched"]}
                                  for w in result["warningDetails"]]})
    return runs


def detection_summary(runs):
    tp = sum(1 for r in runs if r["expected"] and r["predicted"])
    fp = sum(1 for r in runs if not r["expected"] and r["predicted"])
    fn = sum(1 for r in runs if r["expected"] and not r["predicted"])
    tn = sum(1 for r in runs if not r["expected"] and not r["predicted"])
    groups = sorted({g_ for r in runs for g_ in r["expected"] + r["predicted"]})
    by_group = {}
    for name in groups:
        by_group[name] = prf(sum(name in r["correct"] for r in runs), sum(name in r["falseAlarm"] for r in runs),
                             sum(name in r["missed"] for r in runs))
    by_kind = {}
    for kind in sorted({r["kind"] for r in runs}):
        part = [r for r in runs if r["kind"] == kind]
        by_kind[kind] = {"cases": len(part), "flagged": sum(1 for r in part if r["predicted"]),
                         "correct": sum(len(r["correct"]) for r in part), "falseAlarm": sum(len(r["falseAlarm"]) for r in part),
                         "missed": sum(len(r["missed"]) for r in part)}
    return {
        "cases": len(runs),
        "perCase": {"tp": tp, "fp": fp, "fn": fn, "tn": tn, "accuracy": ratio(tp + tn, len(runs)),
                    "precision": ratio(tp, tp + fp), "recall": ratio(tp, tp + fn)},
        "perGroupMicro": prf(sum(len(r["correct"]) for r in runs), sum(len(r["falseAlarm"]) for r in runs),
                             sum(len(r["missed"]) for r in runs)),
        "perGroup": by_group,
        "byKind": by_kind,
        "statusCounts": dict(Counter(r["status"] for r in runs)),
    }


def clean_lists(content):
    """Từ khóa/hashtag có câu sửa rỗng ("nên xóa") thì xóa hẳn phần tử, như Frontend làm khi bấm Áp dụng."""
    return {k: ([x for x in v if x] if k in LIST_FIELDS else v) for k, v in content.items()}


def fix_and_recheck(cases, runs, rules):
    out = []
    for i, (case, run) in enumerate(zip(cases, runs), start=1):
        if not run["warnings"]:
            continue
        request = {**request_of(case, i), "rules": rules}
        targets = fx.fix_targets(request, check_content(request)["warningDetails"])
        blocked = sum(len(t["warnings"]) for t in targets if fx.is_blocked(t))    # hàng cấm/hàng giả: không gợi ý
        called = any(not fx.is_blocked(t) for t in targets)
        g._cooldown_until.clear()
        started = time.monotonic()
        try:
            details = fx.suggest(request)["warningDetails"]
            error = None
        except g.LLMUnavailableError as e:
            details, error = [], str(e)[:300]
        seconds = round(time.monotonic() - started, 1)
        with_fix = [w for w in details if w.get(config.COMPLIANCE_SUGGESTION_FIELD)]
        fixed = clean_lists(fx.apply_suggestions(request_of(case, i), details)) if details else None
        left = check_content({**fixed, "rules": rules})["warningDetails"] if fixed else None
        out.append({"id": case["id"], "kind": case["kind"], "seconds": seconds, "error": error, "calledGemini": called,
                    "warnings": len(details) if details else len(run["warnings"]), "withSuggestion": len(with_fix),
                    "blocked": blocked,
                    "safeAfterApply": bool(fixed) and not left,
                    "remaining": [{"ruleCode": w["ruleCode"], "matched": w["matched"]} for w in left or []],
                    "after": fixed and {k: v for k, v in fixed.items() if k != "contentId"}})
        print(f"{case['id']} | {seconds:>5} giây | câu sửa {len(with_fix)}/{out[-1]['warnings']} | không gợi ý {blocked} | "
              f"{'SAFE' if out[-1]['safeAfterApply'] else 'CÒN CẢNH BÁO' if fixed else 'LỖI GEMINI'}")
        if called:
            time.sleep(config.COMPLIANCE_EVAL_GAP_SECONDS)
    return out


def fix_summary(fixes):
    """Tỷ lệ chỉ tính trên phần được phép sửa; mẫu không gọi Gemini (chỉ có hàng cấm/hàng giả) không tính thời gian."""
    sent = [f for f in fixes if f["calledGemini"]]
    answered = [f for f in sent if f["error"] is None]
    times = [f["seconds"] for f in answered]
    clean = [f for f in sent if not f["blocked"]]
    eligible = sum(f["warnings"] - f["blocked"] for f in answered)
    return {
        "casesWithWarnings": len(fixes),
        "casesNotSentToGemini": len(fixes) - len(sent),
        "casesSentToGemini": len(sent),
        "llmUnavailable": len(sent) - len(answered),
        "warningsBlocked": sum(f["blocked"] for f in fixes),
        "casesWithoutBlocked": len(clean),
        "safeAfterApply": sum(f["safeAfterApply"] for f in clean),
        "safeAfterApplyRate": ratio(sum(f["safeAfterApply"] for f in clean), len(clean)),
        "warningsEligible": eligible,
        "warningsWithSuggestion": sum(f["withSuggestion"] for f in answered),
        "suggestionRate": ratio(sum(f["withSuggestion"] for f in answered), eligible),
        "seconds": {"mean": round(statistics.mean(times), 1), "median": round(statistics.median(times), 1),
                    "max": max(times)} if times else None,
    }


def main():
    cases = load_cases()
    rules = seed_rules()
    runs = detect(cases, rules)
    for r in runs:
        print(f"{r['id']} | nhãn {r['expected'] or '-'} | bộ luật {r['predicted'] or '-'} | "
              f"bỏ sót {r['missed'] or '-'} | báo nhầm {r['falseAlarm'] or '-'}")
    report = {
        "measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"),
        "setup": {"cases": relative(config.COMPLIANCE_EVAL_CASES_PATH),
                  "rules": len(rules), "platform": "shopee (bộ luật seed của AI Service)",
                  "models": [config.LLM_MODEL, config.LLM_FALLBACK_MODEL]},
        "definitions": {
            "perCase": "mỗi mẫu xét có vi phạm hay không: tp = có vi phạm và bị báo; fp = không vi phạm mà bị báo (báo nhầm); "
                       "fn = có vi phạm mà không bị báo (bỏ sót)",
            "perGroup": "xét theo từng nhóm vi phạm (mã luật bỏ đuôi -KEYWORD/-REGEX/-ERROR/-WARNING) trong từng mẫu",
            "safeAfterApply": "áp mọi câu sửa của /compliance/suggest rồi kiểm lại bằng CHÍNH bộ luật đó ra SAFE; chỉ chứng minh "
                              "hết vi phạm theo luật, không chứng minh câu sửa hết vi phạm theo nghĩa; chỉ tính mẫu không "
                              "có cảnh báo hàng cấm/hàng giả (các cảnh báo đó không được gợi ý sửa)",
        },
        "detection": detection_summary(runs),
        "detectionRuns": runs,
    }
    print(json.dumps(report["detection"], ensure_ascii=False, indent=config.JSON_INDENT))
    if "--skip-suggest" not in sys.argv:
        fixes = fix_and_recheck(cases, runs, rules)
        report["suggest"] = fix_summary(fixes)
        report["suggestRuns"] = fixes
        print(json.dumps(report["suggest"], ensure_ascii=False, indent=config.JSON_INDENT))
    config.COMPLIANCE_EVAL_RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.COMPLIANCE_EVAL_RESULT_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"Đã ghi {config.COMPLIANCE_EVAL_RESULT_PATH}")


if __name__ == "__main__":
    main()
