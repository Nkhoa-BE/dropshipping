"""Chatbot hỏi đáp (POST /chat): kiểm request, lấy tài liệu và sản phẩm liên quan, tính số liệu, một lần gọi Gemini.
Không lưu hội thoại: Backend (hoặc client) gửi lại vài lượt gần nhất trong `history`."""
import json
import re
import time

from pydantic import BaseModel, Field

from src import config
from src.chat_facts import build_facts
from src.chat_retriever import Retriever, load_catalog, load_sections, product_name
from src.content_generator import LLMUnavailableError, call_gemini, get_client

ROLES = {"user": "Người dùng", "assistant": "Trợ lý"}


class ChatInputError(Exception):
    """Request không hợp lệ (ứng với HTTP 422)."""


class ChatUnavailableError(Exception):
    """Chatbot không nạp được lúc khởi động (thiếu tài liệu, dữ liệu hỏng...), ứng với HTTP 503 CHAT_UNAVAILABLE."""


class ChatAnswer(BaseModel):
    answer: str = Field(description="Câu trả lời bằng tiếng Việt có dấu.")
    in_scope: bool = Field(description="false nếu câu hỏi không liên quan việc bán hàng hay ứng dụng.")
    used_sources: list[str] = Field(description="Mã đoạn tài liệu đã dùng.")
    product_ids: list[str] = Field(description="referenceId sản phẩm Kho được nhắc tới.")


def redact(text):
    for pattern, replacement in config.CHAT_REDACT_PATTERNS:
        text = re.sub(pattern, replacement, text)
    return text


def parse_request(request):
    if not isinstance(request, dict):
        raise ChatInputError("body phải là một đối tượng JSON")
    message = request.get("message")
    if not isinstance(message, str) or not message.strip():
        raise ChatInputError("thiếu message")
    if len(message) > config.CHAT_MAX_MESSAGE_CHARS:
        raise ChatInputError(f"message dài hơn {config.CHAT_MAX_MESSAGE_CHARS} ký tự")
    history = request.get("history") or []
    if not isinstance(history, list) or not all(
            isinstance(h, dict) and h.get("role") in ROLES and isinstance(h.get("content"), str) for h in history):
        raise ChatInputError('history phải là danh sách {"role": "user" | "assistant", "content": chuỗi}')
    for key in ("product", "dashboard"):
        if request.get(key) is not None and not isinstance(request[key], dict):
            raise ChatInputError(f"{key} phải là một đối tượng hoặc null")
    dashboard = request.get("dashboard")
    if dashboard and len(json.dumps(dashboard, ensure_ascii=False)) > config.CHAT_MAX_DASHBOARD_CHARS:
        raise ChatInputError(f"dashboard dài hơn {config.CHAT_MAX_DASHBOARD_CHARS} ký tự")
    return {"message": redact(message.strip()), "product": request.get("product"), "dashboard": dashboard,
            "history": [{"role": h["role"], "content": redact(h["content"][:config.CHAT_HISTORY_ITEM_CHARS])}
                        for h in history[-config.CHAT_MAX_HISTORY:]]}


def build_prompt(parsed, sections, facts):
    blocks = []
    if parsed["history"]:
        blocks.append("LỊCH SỬ\n" + "\n".join(f"{ROLES[h['role']]}: {h['content']}" for h in parsed["history"]))
    if sections:
        blocks.append("TÀI LIỆU\n" + "\n\n".join(f"[{s['id']}] {s['title']}\n{s['text']}" for s in sections))
    if facts:
        blocks.append("DỮ LIỆU\n" + facts)
    blocks.append("CÂU HỎI\n" + parsed["message"])
    return "\n\n".join(blocks)


def gemini_answer(prompt):
    system = config.CHAT_PROMPT_PATH.read_text(encoding="utf-8")
    deadline = time.monotonic() + config.CHAT_BUDGET_SECONDS
    response = call_gemini(get_client(), prompt, deadline, system_instruction=system, schema=ChatAnswer,
                           temperature=config.CHAT_TEMPERATURE)
    if response.parsed is None:
        raise LLMUnavailableError("Gemini không trả JSON đúng cấu trúc yêu cầu")
    return response.parsed


class ChatAssistant:
    def __init__(self, scorer, retriever):
        self.scorer = scorer
        self.retriever = retriever

    @classmethod
    def load(cls, scorer):
        return cls(scorer, Retriever(scorer.model, load_sections(config.CHAT_DOCS_DIR), load_catalog()))

    def prepare(self, parsed):
        """(prompt, các đoạn tài liệu, sản phẩm đã đưa vào dữ liệu). Câu hỏi nối tiếp ("còn giá thì sao?") được tìm sản phẩm
        kèm câu hỏi trước đó."""
        previous = [h["content"] for h in parsed["history"] if h["role"] == "user"][-1:]
        query = " ".join(previous + [parsed["message"]])
        sections = self.retriever.sections
        similar = self.retriever.search_products(query)
        categories = self.retriever.categories_in(parsed["message"])
        top = [p for p in self.retriever.top_products(categories) if p not in similar]
        facts = build_facts(self.scorer, parsed["product"], parsed["dashboard"], similar, top, categories,
                            parsed["message"])
        return build_prompt(parsed, sections, facts), sections, similar + top

    def answer(self, request, ask=None):
        """ask(prompt) -> ChatAnswer, để test thay Gemini."""
        parsed = parse_request(request)
        prompt, sections, products = self.prepare(parsed)
        result = (ask or gemini_answer)(prompt)
        titles = {s["id"]: s["title"] for s in sections}
        by_id = {p["referenceId"]: p for p in products}
        return {
            "answer": result.answer.strip(),
            "inScope": result.in_scope,
            # chỉ trả những gì thực sự đã gửi cho Gemini, không tin mã do model tự đặt
            "sources": [titles[i] for i in dict.fromkeys(result.used_sources) if i in titles],
            "suggestedProducts": [{"referenceId": i, "name": product_name(by_id[i]), "overallScore": by_id[i]["overallScore"]}
                                  for i in dict.fromkeys(result.product_ids) if i in by_id],
        }
