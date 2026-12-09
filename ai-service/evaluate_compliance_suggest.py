"""Đo thời gian và kết quả của POST /compliance/suggest với từng model Gemini riêng (không chuyển model dự phòng), để Backend
đặt thời gian chờ đúng. GỌI GEMINI THẬT: mỗi lượt 1-2 lần gọi, giãn cách COMPLIANCE_SUGGEST_EVAL_GAP_SECONDS để không vượt
15 yêu cầu/phút. Chạy: python evaluate_compliance_suggest.py
Ghi kết quả vào data/eval/results/compliance_suggest_timing.json."""
import json
import statistics
import time
from datetime import datetime

from src import config
from src import content_generator as g
from src import compliance_fixer as fx
from src.content_compliance_check import seed_rules


def run_once(request):
    started = time.monotonic()
    try:
        out = fx.suggest(request)
        outcome = "ok"
        details = out["warningDetails"]
        error = None
    except g.LLMUnavailableError as e:
        outcome, details, error = "llm_unavailable", [], str(e)[:300]
    seconds = round(time.monotonic() - started, 1)
    suggested = [w for w in details if w.get(config.COMPLIANCE_SUGGESTION_FIELD)]    # null: không sửa được hoặc bị chặn
    return {"seconds": seconds, "outcome": outcome, "warnings": len(details), "withSuggestion": len(suggested),
            "suggestions": sorted({w[config.COMPLIANCE_SUGGESTION_FIELD]["text"] for w in suggested}), "error": error}


def summary(runs):
    ok = [r["seconds"] for r in runs if r["outcome"] == "ok"]
    times = [r["seconds"] for r in runs]
    return {"runs": len(runs), "ok": len(ok), "secondsMedian": round(statistics.median(times), 1) if times else None,
            "secondsMax": max(times) if times else None, "secondsMedianOk": round(statistics.median(ok), 1) if ok else None,
            "secondsMaxOk": max(ok) if ok else None,
            "warnings": sum(r["warnings"] for r in runs), "withSuggestion": sum(r["withSuggestion"] for r in runs)}


def main():
    cases = json.loads(config.COMPLIANCE_SUGGEST_EVAL_CASES_PATH.read_text(encoding="utf-8"))
    rules = seed_rules()
    models = list(dict.fromkeys(m for m in (config.LLM_MODEL, config.LLM_FALLBACK_MODEL) if m))
    saved = (config.LLM_MODEL, config.LLM_FALLBACK_MODEL)
    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"),
              "budgetSeconds": config.COMPLIANCE_FIX_BUDGET_SECONDS, "repeats": config.COMPLIANCE_SUGGEST_EVAL_REPEATS,
              "models": {}}
    try:
        for model in models:
            config.LLM_MODEL = config.LLM_FALLBACK_MODEL = model      # ép một model, không chuyển dự phòng
            runs = []
            for repeat in range(config.COMPLIANCE_SUGGEST_EVAL_REPEATS):
                for case in cases:
                    g._cooldown_until.clear()
                    result = {"case": case["id"], "repeat": repeat + 1, **run_once({**case["request"], "rules": rules})}
                    runs.append(result)
                    print(f"{model} | {case['id']:<14} | lần {repeat + 1} | {result['seconds']:>5} giây | {result['outcome']} | "
                          f"câu sửa {result['withSuggestion']}/{result['warnings']} cảnh báo"
                          + (f" | {result['error'][:120]}" if result["error"] else ""))
                    time.sleep(config.COMPLIANCE_SUGGEST_EVAL_GAP_SECONDS)
            report["models"][model] = {"summary": summary(runs), "runs": runs}
            print(f"==> {model}: {report['models'][model]['summary']}")
    finally:
        config.LLM_MODEL, config.LLM_FALLBACK_MODEL = saved
    config.COMPLIANCE_SUGGEST_EVAL_RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.COMPLIANCE_SUGGEST_EVAL_RESULT_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")
    print(f"Đã ghi {config.COMPLIANCE_SUGGEST_EVAL_RESULT_PATH}")


if __name__ == "__main__":
    main()
