"""Chat thử trong terminal, không cần Backend hay mở máy chủ (GỌI GEMINI THẬT).
Chạy: python chat_cli.py             hỏi đáp chung
      python chat_cli.py --context   gửi kèm sản phẩm và số liệu MẪU trong data/demo/chat_context.json
Gõ "thoat" để dừng."""
import json
import sys

from src import chat_service as cs
from src import config
from src.research_scorer import ResearchScorer


def main():
    context = {}
    if "--context" in sys.argv:
        data = json.loads(config.CHAT_EVAL_CONTEXT_PATH.read_text(encoding="utf-8"))
        context = {"product": data["product"], "dashboard": data["dashboard"]}
    print("Đang nạp...")
    chat = cs.ChatAssistant.load(ResearchScorer.load())
    history = []
    while True:
        message = input("\nBạn: ").strip()
        if message.lower() in ("thoat", "thoát", "exit"):
            return
        if not message:
            continue
        try:
            out = chat.answer({"message": message, "history": history, **context})
        except (cs.ChatInputError, cs.LLMUnavailableError) as e:
            print(f"Lỗi: {e}")
            continue
        print(f"\nTrợ lý: {out['answer']}")
        if out["sources"]:
            print("  (nguồn: " + "; ".join(out["sources"]) + ")")
        history += [{"role": "user", "content": message}, {"role": "assistant", "content": out["answer"]}]


if __name__ == "__main__":
    main()
