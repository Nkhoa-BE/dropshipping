"""Bộ kiểm tra nhanh trước demo: gọi lần lượt các endpoint của một máy chủ ai-service ĐANG CHẠY
và in ĐẠT hoặc KHÔNG ĐẠT cho từng bước. Mã thoát 0 nếu tất cả đạt, 1 nếu có bước hỏng.

Cách dùng (mở máy chủ trước: python -m uvicorn src.api:app --port 8000):
    python demo_smoke_test.py                  kiểm tra máy chủ ở địa chỉ mặc định, gồm cả bước gọi Gemini
    python demo_smoke_test.py --skip-content   bỏ các bước gọi Gemini (Content, câu sửa Compliance, chatbot)
    python demo_smoke_test.py --url http://host:8000 --cases đường_dẫn.json

Khóa API đọc từ .env (AI_SERVICE_API_KEY) và không bao giờ được in ra."""
import argparse
import json
import os
import sys
import time

import httpx

from src import compliance_fixer as fx
from src import config
from src.content_validator import validate_content

PASS, FAIL = "ĐẠT", "KHÔNG ĐẠT"
RESEARCH_KEYS = {"productId", "competitivenessScore", "similarProducts", "overallScore"}   # 4 khóa của C.1
# Contract V2.11: thêm scoreBreakdown và explanations (khi bật RESEARCH_INCLUDE_EXPLANATION) và nameVi tùy chọn trong similarProducts
EXPLANATION_KEYS = {config.EXPLAIN_BREAKDOWN_FIELD, config.EXPLAIN_SENTENCES_FIELD}
SIMILAR_KEYS = {"referenceId", "name", "similarityScore"}
CONTENT_KEYS = ("title", "description", "keywords", "hashtags")
WARNING_KEYS = {"field", "itemIndex", "message", "ruleCode", "source", "matched", "start", "end"}
SUGGESTION_KEYS = {"text", "start", "end"}       # /compliance/suggest (docs/proposal_compliance_suggestion.md)
CHAT_KEYS = {"answer", "inScope", "sources", "suggestedProducts"}     # Contract C.5
CHAT_PRODUCT_KEYS = {"referenceId", "name", "overallScore"}


def describe(resp):
    """Tóm tắt một response lỗi để người đọc biết lỗi ở đâu."""
    try:
        body = resp.json()
        return f"HTTP {resp.status_code} {body.get('error')}: {str(body.get('message'))[:140]}"
    except ValueError:
        return f"HTTP {resp.status_code} {resp.text[:140]}"


class Smoke:
    def __init__(self, base_url, api_key):
        self.base_url = base_url
        self.client = httpx.Client(base_url=base_url)
        self.api_key = api_key
        self.results = []
        self.generated = None          # nội dung Gemini vừa sinh, để đưa tiếp qua Compliance

    def post(self, path, body, with_key=True):
        headers = {config.API_KEY_HEADER: self.api_key} if with_key else {}
        return self.client.post(path, json=body, headers=headers, timeout=config.SMOKE_TIMEOUT_SECONDS[path])

    def step(self, label, check):
        """Chạy một bước; check trả None nếu đạt, hoặc chuỗi mô tả lỗi."""
        start = time.perf_counter()
        try:
            problem = check()
        except httpx.ConnectError:
            problem = f"không kết nối được tới {self.base_url} (đã mở máy chủ chưa?)"
        except httpx.TimeoutException:
            problem = "vượt thời gian Backend chờ theo Contract A.3"
        except Exception as e:     # noqa: BLE001 - mọi lỗi bất ngờ cũng phải thành KHÔNG ĐẠT, không làm script dừng
            problem = f"lỗi bất ngờ {type(e).__name__}: {e}"
        elapsed = time.perf_counter() - start
        ok = problem is None
        self.results.append(ok)
        print(f"{PASS if ok else FAIL:9} | {label} ({elapsed:.1f} s)" + ("" if ok else f"\n          -> {problem}"))
        return ok

    # ---- Các bước ----

    def check_server(self):
        resp = self.client.get(config.SMOKE_OPENAPI_PATH, timeout=config.SMOKE_TIMEOUT_SECONDS[config.API_COMPLIANCE_PATH])
        return None if resp.status_code == 200 else f"HTTP {resp.status_code} khi hỏi {config.SMOKE_OPENAPI_PATH}"

    def check_auth(self):
        resp = self.post(config.API_COMPLIANCE_PATH, {"contentId": 0, "rules": []}, with_key=False)
        body = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
        if resp.status_code != config.API_UNAUTHORIZED_STATUS or body.get("error") != config.API_UNAUTHORIZED_ERROR:
            return f"gọi không có khóa phải bị từ chối 401, nhưng nhận {describe(resp)}"
        ok = self.post(config.API_COMPLIANCE_PATH, {"contentId": 0, "rules": []})
        return None if ok.status_code == 200 else f"có khóa mà vẫn bị từ chối: {describe(ok)} (khóa trong .env có khớp máy chủ không?)"

    def check_research(self, case):
        resp = self.post(config.API_RESEARCH_PATH, case["request"])
        if resp.status_code != 200:
            return describe(resp)
        body = resp.json()
        expected_keys = RESEARCH_KEYS | EXPLANATION_KEYS if config.RESEARCH_INCLUDE_EXPLANATION else RESEARCH_KEYS
        if set(body) != expected_keys:
            return f"khóa trả về {sorted(body)} khác Contract {sorted(expected_keys)}"
        if body["productId"] != case["request"]["productId"]:
            return f"productId trả về {body['productId']} khác request"
        for key in ("competitivenessScore", "overallScore"):
            if not isinstance(body[key], (int, float)) or not 0 <= body[key] <= config.RESEARCH_SCORE_SCALE:
                return f"{key} = {body[key]!r} ngoài khoảng 0..{config.RESEARCH_SCORE_SCALE}"
        similar = body["similarProducts"]
        if len(similar) != config.RESEARCH_NEIGHBOR_COUNT or len(similar) > config.SMOKE_MAX_SIMILAR_PRODUCTS:
            return (f"similarProducts có {len(similar)} phần tử, mong đợi {config.RESEARCH_NEIGHBOR_COUNT} "
                    f"(Backend từ chối quá {config.SMOKE_MAX_SIMILAR_PRODUCTS})")
        for item in similar:
            if set(item) - {config.RESEARCH_SIMILAR_NAME_VI_FIELD} != SIMILAR_KEYS or not 0 <= item["similarityScore"] <= 1 or not isinstance(item["referenceId"], str) \
                    or not item["referenceId"] or not item["name"]:
                return f"phần tử similarProducts sai định dạng hoặc rỗng: {item}"
        if len({item["referenceId"] for item in similar}) != len(similar):
            return "referenceId bị trùng trong cùng mảng (Backend coi là sai hợp đồng)"
        excluded = case["request"].get("referenceId")
        if excluded is not None and excluded in {item["referenceId"] for item in similar}:
            return f"request có referenceId {excluded} nhưng sản phẩm này vẫn nằm trong similarProducts (phải bị loại, Contract V2.5)"
        return None

    def compliance_request(self, text):
        rules = json.loads(config.COMPLIANCE_SEED_PATH.read_text(encoding="utf-8"))
        rules = [{k: v for k, v in r.items() if k not in ("name", "legalReference")} for r in rules]
        return {"contentId": 0, "title": "", "description": "", "keywords": [], "hashtags": [], **text, "rules": rules}

    def check_compliance(self, case):
        resp = self.post(config.API_COMPLIANCE_PATH, self.compliance_request(case["text"]))
        if resp.status_code != 200:
            return describe(resp)
        body = resp.json()
        if body["status"] != case["expectStatus"]:
            return f"status = {body['status']}, mong đợi {case['expectStatus']}: {[w['ruleCode'] for w in body['warningDetails']]}"
        codes = {w["ruleCode"] for w in body["warningDetails"]}
        missing = [c for c in case["expectRuleCodes"] if c not in codes]
        if missing:
            return f"thiếu cảnh báo {missing}, có {sorted(codes)}"
        for w in body["warningDetails"]:
            if set(w) != WARNING_KEYS:
                return f"cảnh báo sai khóa: {sorted(w)}"
            original = case["text"][w["field"]] if w["itemIndex"] is None else case["text"][w["field"]][w["itemIndex"]]
            if original[w["start"]:w["end"]] != w["matched"]:
                return f"vị trí start/end của {w['ruleCode']} không khớp văn bản gốc"
        return None

    def check_suggest(self, case):
        """/compliance/suggest: định dạng suggestion của từng cảnh báo, rồi áp mọi câu sửa và kiểm lại bằng /compliance/check."""
        request = self.compliance_request(case["text"])
        resp = self.post(config.API_COMPLIANCE_SUGGEST_PATH, request)
        if resp.status_code == config.API_LLM_UNAVAILABLE_STATUS:
            return f"Gemini không phản hồi, {describe(resp)}. Lỗi này nằm ở nhà cung cấp mô hình, /compliance/check vẫn chạy"
        if resp.status_code != 200:
            return describe(resp)
        details = resp.json()["warningDetails"]
        if not details:
            return "mẫu phải có vi phạm nhưng không có cảnh báo nào"
        key = config.COMPLIANCE_SUGGESTION_FIELD
        for w in details:
            if set(w) != WARNING_KEYS | {key}:
                return f"cảnh báo sai khóa: {sorted(w)}"
            s = w[key]
            if s is None:
                continue
            original = fx.item_text(request, w["field"], w["itemIndex"])
            if set(s) != SUGGESTION_KEYS or not 0 <= s["start"] <= w["start"] < w["end"] <= s["end"] <= len(original):
                return f"suggestion của {w['ruleCode']} sai định dạng hoặc không bao đoạn vi phạm: {s}"
            if len(s["text"]) > config.COMPLIANCE_SUGGESTION_MAX_CHARS[w["field"]]:
                return f"suggestion của {w['ruleCode']} dài {len(s['text'])} ký tự, vượt giới hạn"
        blocked = sorted(case.get("expectNoSuggestion", []))    # luật hàng cấm/hàng giả: phải null và còn nguyên sau khi áp
        missing = sorted(w["ruleCode"] for w in details if w[key] is None)
        if missing != blocked:
            return f"cảnh báo không có câu sửa là {missing}, phải đúng là {blocked}"
        recheck = self.post(config.API_COMPLIANCE_PATH, fx.apply_suggestions(request, details))
        if recheck.status_code != 200:
            return describe(recheck)
        left = recheck.json()["warningDetails"]
        if sorted(w["ruleCode"] for w in left) != blocked:
            return f"áp câu sửa rồi kiểm lại còn {[(w['ruleCode'], w['matched']) for w in left]}, phải đúng là {blocked}"
        return None

    def check_suggest_safe(self, case):
        resp = self.post(config.API_COMPLIANCE_SUGGEST_PATH, self.compliance_request(case["text"]))
        if resp.status_code != 200:
            return describe(resp)
        body = resp.json()
        if body != {"contentId": 0, "status": config.COMPLIANCE_STATUS_SAFE, "warningDetails": []}:
            return f"mong đợi SAFE và warningDetails rỗng, nhận {body}"
        return None

    def check_prohibited(self, path, case):
        resp = self.post(path, case["request"])
        body = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
        if resp.status_code != config.API_PRODUCT_PROHIBITED_STATUS or body.get("error") != config.API_PRODUCT_PROHIBITED_ERROR:
            return f"sản phẩm cấm phải bị từ chối {config.API_PRODUCT_PROHIBITED_STATUS} {config.API_PRODUCT_PROHIBITED_ERROR}, nhưng nhận {describe(resp)}"
        if body.get("ruleCode") != case["expectRuleCode"]:
            return f"ruleCode = {body.get('ruleCode')!r}, mong đợi {case['expectRuleCode']!r}"
        return None

    def check_content(self, case):
        resp = self.post(config.API_CONTENT_PATH, case["request"])
        if resp.status_code == config.API_LLM_UNAVAILABLE_STATUS:
            return f"Gemini không phản hồi, {describe(resp)}. Lỗi này nằm ở nhà cung cấp mô hình, không phải ở luật hay Research"
        if resp.status_code != 200:
            return describe(resp)
        body = resp.json()
        missing = [k for k in CONTENT_KEYS if k not in body]
        if missing:
            return f"thiếu trường {missing}"
        errors, _warnings = validate_content({k: body[k] for k in CONTENT_KEYS},
                                             " ".join(str(v) for v in case["request"].values()))
        if errors:
            return f"nội dung không qua kiểm tra: {errors[:2]}"
        self.generated = {k: body[k] for k in CONTENT_KEYS}
        return None

    def check_chat(self, case):
        """/chat (Contract C.5): đủ 4 khóa đúng kiểu, câu trong phạm vi, câu trả lời có con số AI Service đã tính."""
        resp = self.post(config.API_CHAT_PATH, case["request"])
        if resp.status_code != 200:
            return describe(resp)
        body = resp.json()
        if set(body) != CHAT_KEYS:
            return f"khóa trả về {sorted(body)} khác Contract {sorted(CHAT_KEYS)}"
        if not isinstance(body["answer"], str) or not body["answer"].strip():
            return "answer rỗng hoặc không phải chuỗi"
        if body["inScope"] is not True:
            return f"inScope = {body['inScope']!r}, câu hỏi này phải trong phạm vi"
        if not isinstance(body["sources"], list) or not all(isinstance(s, str) for s in body["sources"]):
            return f"sources phải là danh sách chuỗi: {body['sources']!r}"
        if not isinstance(body["suggestedProducts"], list) \
                or not all(set(p) == CHAT_PRODUCT_KEYS for p in body["suggestedProducts"]):
            return f"suggestedProducts sai định dạng: {body['suggestedProducts']!r}"
        if case["expectInAnswer"] not in body["answer"]:
            return f"answer không có số {case['expectInAnswer']}: {body['answer'][:200]}"
        return None

    def check_generated_is_not_error(self):
        if self.generated is None:
            return "không có nội dung vừa sinh để kiểm tra (bước Content ở trên không đạt)"
        resp = self.post(config.API_COMPLIANCE_PATH, self.compliance_request(self.generated))
        if resp.status_code != 200:
            return describe(resp)
        body = resp.json()
        if body["status"] == config.COMPLIANCE_SEVERITIES[-1]:
            return f"nội dung do AI sinh bị Compliance báo {body['status']}: {[w['matched'] for w in body['warningDetails']]}"
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--url", default=os.getenv(config.SMOKE_BASE_URL_ENV) or config.SMOKE_BASE_URL_DEFAULT)
    parser.add_argument("--cases", default=str(config.SMOKE_CASES_PATH))
    parser.add_argument("--skip-content", action="store_true", help="bỏ bước gọi Gemini")
    args = parser.parse_args()

    if not config.API_KEY:
        print(f"{FAIL:9} | thiếu biến {config.API_KEY_ENV} trong .env (cùng giá trị với máy chủ)")
        return 1
    with open(args.cases, encoding="utf-8") as f:
        cases = json.load(f)

    smoke = Smoke(args.url, config.API_KEY)
    print(f"Kiểm tra nhanh máy chủ {args.url}\n")
    if not smoke.step("Máy chủ đang chạy", smoke.check_server):
        print("\nKhông có máy chủ thì không kiểm được gì nữa: bỏ các bước còn lại.")
        return 1
    smoke.step("Xác thực khóa: không khóa bị 401, có khóa được vào", smoke.check_auth)
    for case in cases["research"]:
        smoke.step(f"Research: {case['label']}", lambda c=case: smoke.check_research(c))
    for case in cases["compliance"]:
        smoke.step(f"Compliance: {case['label']}", lambda c=case: smoke.check_compliance(c))
    for path, key, name in ((config.API_RESEARCH_PATH, "researchProhibited", "Research"),
                            (config.API_CONTENT_PATH, "contentProhibited", "Content")):
        for case in cases[key]:      # không gọi Gemini nên chạy cả khi --skip-content
            smoke.step(f"{name}: {case['label']}", lambda c=case, p=path: smoke.check_prohibited(p, c))
    for case in cases["suggestSafe"]:    # không gọi Gemini nên chạy cả khi --skip-content
        smoke.step(case["label"], lambda c=case: smoke.check_suggest_safe(c))
    if args.skip_content:
        print("(bỏ qua các bước gọi Gemini: Content, câu sửa Compliance và chatbot, theo --skip-content)")
    else:
        for case in cases["content"]:
            smoke.step(f"Content: {case['label']}", lambda c=case: smoke.check_content(c))
        smoke.step("Nội dung AI vừa sinh đi qua Compliance không bị ERROR", smoke.check_generated_is_not_error)
        for case in cases["suggest"]:
            smoke.step(case["label"], lambda c=case: smoke.check_suggest(c))
        for case in cases["chat"]:
            smoke.step(case["label"], lambda c=case: smoke.check_chat(c))

    failed = smoke.results.count(False)
    print(f"\nTổng: {smoke.results.count(True)}/{len(smoke.results)} bước đạt" + ("  -> TẤT CẢ ĐẠT" if not failed else f"  -> {failed} bước KHÔNG ĐẠT"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
