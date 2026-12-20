"""Đo chatbot trên bộ câu hỏi data/eval/chat_eval_cases.json.
Chạy: python evaluate_chat.py            (GỌI GEMINI THẬT, khoảng 5 phút)
      python evaluate_chat.py --rescore  (chấm lại "số lạ" trên câu trả lời đã lưu, không gọi Gemini)
Đo: từ chối đúng/sai, câu trả lời có dựa đúng đoạn tài liệu (expectDocs nằm trong nguồn model khai), số lạ, thời gian.
Câu có "holdout": true viết sau lần sửa cuối và trước khi chạy, được tổng hợp riêng.
Kết quả ghi vào data/eval/results/chat_eval.json. "Số lạ" = số từ 3 chữ số trở lên có trong câu trả lời nhưng không có trong
dữ liệu gửi đi (dấu hiệu tự bịa hoặc tự tính); kiểm tự động, vẫn cần người đọc câu trả lời. Trước khi so, cách viết số
được chuẩn hóa: bỏ dấu ngăn hàng nghìn (306.000 = 306000) và số 0 thừa ở phần thập phân (56.60 = 56,6)."""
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


def canonical_number(token):
    """Một cách viết duy nhất cho mỗi giá trị: số nguyên không dấu ngăn, số thập phân dùng dấu chấm, không có 0 thừa."""
    token = token.rstrip(".,")
    decimal = re.fullmatch(r"(\d+)[.,](\d+)", token)
    if decimal and not re.fullmatch(r"[1-9]\d{0,2}[.,]\d{3}", token):   # "306.000" là hàng nghìn, không phải thập phân
        whole, fraction = decimal.group(1), decimal.group(2).rstrip("0")
        return f"{whole}.{fraction}" if fraction else whole
    return re.sub(r"[.,]", "", token)


def numbers(text):
    found = (canonical_number(m) for m in re.findall(r"\d[\d.,]*", text))
    return {n for n in found if len(n.replace(".", "")) >= config.CHAT_EVAL_NUMBER_DIGITS}


def build_request(case, context):
    request = {"message": case["message"]}
    if case.get("context"):
        request.update(product=context["product"], dashboard=context["dashboard"])
    return request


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


def write_report(report):
    print(json.dumps(report["summary"], ensure_ascii=False, indent=config.JSON_INDENT))
    config.CHAT_EVAL_RESULT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=config.JSON_INDENT) + "\n",
                                            encoding="utf-8")
    print(f"Đã ghi {config.CHAT_EVAL_RESULT_PATH}")


def rescore(chat, spec, context):
    """Chỉ tính lại "số lạ" và phần tổng hợp. Dữ liệu gửi đi được dựng lại tại máy, nên chỉ đúng khi tài liệu, danh mục và
    cách dựng dữ liệu chưa đổi từ lúc đo."""
    report = json.loads(config.CHAT_EVAL_RESULT_PATH.read_text(encoding="utf-8"))
    cases = {c["id"]: c for c in spec["cases"]}
    before = report["summary"]["all"]["answersWithUnknownNumbers"]
    for run in report["runs"]:
        case = cases[run["id"]]
        if case["message"] != run["message"]:
            sys.exit(f"Câu {run['id']} đã đổi so với lúc đo, không chấm lại được")
        if "answer" in run:
            prompt = chat.prepare(cs.parse_request(build_request(case, context)))[0]
            run["unknownNumbers"] = sorted(numbers(run["answer"]) - numbers(prompt))
    report["summary"] = {"all": summarize(report["runs"]),
                         "holdout": summarize([r for r in report["runs"] if r["holdout"]])}
    report["rescored"] = {"at": datetime.now().astimezone().isoformat(timespec="seconds"),
                          "change": "Chuẩn hóa cách viết số trước khi so (56.60 = 56.6); không gọi lại Gemini",
                          "answersWithUnknownNumbersBefore": before}
    write_report(report)


def main():
    if sys.argv[1:] not in ([], ["--rescore"]):
        sys.exit(f"Tham số không hợp lệ: {sys.argv[1:]}. Chỉ nhận --rescore.")
    spec = json.loads(config.CHAT_EVAL_CASES_PATH.read_text(encoding="utf-8"))
    context = json.loads(config.CHAT_EVAL_CONTEXT_PATH.read_text(encoding="utf-8"))
    chat = cs.ChatAssistant.load(ResearchScorer.load())
    if sys.argv[1:]:
        return rescore(chat, spec, context)
    titles = {s["id"]: s["title"] for s in chat.retriever.sections}
    runs = []
    for case in spec["cases"]:
        request = build_request(case, context)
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
    write_report(report)


if __name__ == "__main__":
    main()
