"""Đo chatbot trên bộ câu hỏi data/eval/chat_eval_cases.json.
Chạy: python evaluate_chat.py      (GỌI GEMINI THẬT, khoảng 5 phút)
Đo: từ chối đúng/sai, câu trả lời có dựa đúng đoạn tài liệu (expectDocs nằm trong nguồn model khai), số lạ, thời gian.
Câu có "holdout": true viết sau lần sửa cuối và trước khi chạy, được tổng hợp riêng.
Kết quả ghi vào data/eval/results/chat_eval.json. "Số lạ" = số từ 3 chữ số trở lên có trong câu trả lời nhưng không có trong
dữ liệu gửi đi (dấu hiệu tự bịa hoặc tự tính); kiểm tự động, vẫn cần người đọc câu trả lời."""
import json
import re
import statistics
import sys
import time
from datetime import datetime

from src import chat_service as cs
from src import config
from src import content_generator as g
from src.research_scorer import ResearchScorer


def numbers(text):
    return {n for n in (re.sub(r"[.,\s]", "", m) for m in re.findall(r"\d[\d.,]*", text)) if len(n) >= config.CHAT_EVAL_NUMBER_DIGITS}


def summarize(runs):
    answered = [r for r in runs if "answer" in r]
    outside = [r for r in answered if not r["inScopeExpected"]]
    sourced = [r for r in answered if r["sourceHit"] is not None]
    return {"cases": len(runs), "answered": len(answered), "unavailable": len(runs) - len(answered),
            "outOfScopeCases": len(outside), "refusedCorrectly": sum(not r["inScope"] for r in outside),
            "refusedWrongly": [r["id"] for r in answered if r["inScopeExpected"] and not r["inScope"]],
            "sourceCases": len(sourced), "sourceHits": sum(r["sourceHit"] for r in sourced),
            "sourceMissed": [r["id"] for r in sourced if not r["sourceHit"]],
            "answersWithUnknownNumbers": [r["id"] for r in answered if r["unknownNumbers"]],
            "secondsMedian": round(statistics.median(r["seconds"] for r in answered), 1) if answered else None,
            "secondsMax": max((r["seconds"] for r in answered), default=None)}


def main():
    if sys.argv[1:]:
        sys.exit(f"Tham số không hợp lệ: {sys.argv[1:]}. Script không nhận tham số.")
    spec = json.loads(config.CHAT_EVAL_CASES_PATH.read_text(encoding="utf-8"))
    context = json.loads(config.CHAT_EVAL_CONTEXT_PATH.read_text(encoding="utf-8"))
    chat = cs.ChatAssistant.load(ResearchScorer.load())
    titles = {s["id"]: s["title"] for s in chat.retriever.sections}
    runs = []
    for case in spec["cases"]:
        request = {"message": case["message"]}
        if case.get("context"):
            request.update(product=context["product"], dashboard=context["dashboard"])
        prompt = chat.prepare(cs.parse_request(request))[0]
        run = {"id": case["id"], "message": case["message"], "holdout": case.get("holdout", False),
               "inScopeExpected": case["inScope"]}
        started = time.monotonic()
        try:
            out = chat.answer(request)
            run.update(answer=out["answer"], inScope=out["inScope"], sources=out["sources"],
                       products=[p["name"] for p in out["suggestedProducts"]],
                       sourceHit=any(titles[d] in out["sources"] for d in case["expectDocs"]) if case.get("expectDocs") else None,
                       unknownNumbers=sorted(numbers(out["answer"]) - numbers(prompt)))
        except g.LLMUnavailableError as e:
            run["error"] = str(e)[:200]
        run["seconds"] = round(time.monotonic() - started, 1)
        print(f"{run['id']} | {run['seconds']:>5} giây | inScope {run.get('inScope')} | đúng nguồn {run.get('sourceHit')} | "
              f"số lạ {run.get('unknownNumbers')}")
        time.sleep(config.CHAT_EVAL_GAP_SECONDS)
        runs.append(run)

    report = {"measuredAt": datetime.now().astimezone().isoformat(timespec="seconds"), "author": spec["author"],
              "setup": {"models": [config.LLM_MODEL, config.LLM_FALLBACK_MODEL], "documentSections": len(titles)},
              "summary": {"all": summarize(runs), "holdout": summarize([r for r in runs if r["holdout"]])}, "runs": runs}
    print(json.dumps(report["summary"], ensure_ascii=False, indent=config.JSON_INDENT))
    config.CHAT_EVAL_RESULT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n",
                                            encoding="utf-8")
    print(f"Đã ghi {config.CHAT_EVAL_RESULT_PATH}")


if __name__ == "__main__":
    main()
