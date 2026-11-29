"""Dịch tên sản phẩm tiếng Anh sang tiếng Việt bằng Gemini, mỗi lần gọi một lô tên. Tên tiếng Việt chỉ để hiển thị;
Research vẫn chấm điểm bằng tên tiếng Anh gốc nên điểm không đổi."""
import json
import time
import unicodedata

from pydantic import BaseModel, Field

from src import config
from src.content_generator import LLMUnavailableError, call_gemini, get_client


class NameTranslation(BaseModel):
    index: int = Field(description="Số thứ tự của tên gốc, giữ nguyên như đầu vào.")
    nameVi: str = Field(description="Tên sản phẩm bằng tiếng Việt CÓ DẤU đầy đủ.")


class NameBatch(BaseModel):
    items: list[NameTranslation]


def load_names_vi():
    if not config.NAME_VI_PATH.exists():
        return {}
    return json.loads(config.NAME_VI_PATH.read_text(encoding="utf-8"))


def save_names_vi(names_vi):
    config.NAME_VI_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.NAME_VI_PATH.write_text(
        json.dumps(names_vi, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")


def build_batch_input(names):
    """Danh sách đánh số từ 1: Gemini trả lại theo đúng số thứ tự để ghép về sản phẩm."""
    return "\n".join(f"{i}. {name}" for i, name in enumerate(names, start=1))


def has_vietnamese_marks(text):
    """Có ít nhất một chữ mang dấu (ố, ứ, ẫ, ...) hoặc chữ đ. Tách dấu bằng Unicode NFD nên không sót chữ nào,
    khác với danh sách liệt kê tay CONTENT_DIACRITIC_CHARS (thiếu ố, ứ, ẫ, ầ, ề...)."""
    return any(c in "đĐ" or unicodedata.combining(c) for c in unicodedata.normalize("NFD", text))


def name_problem(name_en, name_vi):
    """Lý do một bản dịch không dùng được, hoặc None nếu đạt."""
    if not name_vi:
        return "rỗng"
    if len(name_vi) > config.NAME_VI_MAX_CHARS:
        return f"dài {len(name_vi)} ký tự, tối đa {config.NAME_VI_MAX_CHARS}"
    if name_vi.casefold() == name_en.strip().casefold():
        return "giữ nguyên tiếng Anh"
    if not has_vietnamese_marks(name_vi):
        return "không có chữ tiếng Việt có dấu"
    return None


def parse_batch(names, items):
    """Ghép kết quả Gemini về từng tên gốc. Trả về (đạt {số thứ tự: tên Việt}, hỏng {số thứ tự: lý do}).
    Số thứ tự thiếu hoặc lạ đều được xử lý: thiếu thì tính là hỏng, lạ thì bỏ qua."""
    by_index = {}
    for item in items:
        by_index.setdefault(item.index, item.nameVi.strip())     # trùng số thứ tự thì lấy bản đầu
    good, bad = {}, {}
    for i, name_en in enumerate(names, start=1):
        if i not in by_index:
            bad[i] = "Gemini không trả kết quả cho tên này"
            continue
        problem = name_problem(name_en, by_index[i])
        if problem:
            bad[i] = f"{problem}: {by_index[i]!r}"
        else:
            good[i] = by_index[i]
    return good, bad


def gemini_translate(names):
    """Gọi Gemini (model chính, lỗi thì model dự phòng) cho một lô tên; trả về danh sách NameTranslation."""
    system = config.NAME_VI_PROMPT_PATH.read_text(encoding="utf-8").format(max_chars=config.NAME_VI_MAX_CHARS)
    response = call_gemini(get_client(), build_batch_input(names), time.monotonic() + config.NAME_VI_BUDGET_SECONDS,
                           system_instruction=system, schema=NameBatch, temperature=config.NAME_VI_TEMPERATURE)
    if response.parsed is None:
        raise ValueError("Gemini không trả JSON đúng cấu trúc yêu cầu")
    return response.parsed.items


def translate_missing(products, names_vi, translate=gemini_translate, after_batch=lambda names_vi: None):
    """Dịch tên các sản phẩm chưa có trong names_vi ({pid: tên Việt}, được cập nhật tại chỗ).
    Tên dịch hỏng được gửi lại ở vòng sau, tối đa NAME_VI_ROUNDS vòng. after_batch được gọi sau mỗi lô
    (để lưu file và chờ giữa các lần gọi). Trả về {pid: lý do} của các tên vẫn chưa dịch được."""
    todo = [(str(p[config.PRODUCT_ID_FIELD]), p[config.NAME_FIELD]) for p in products
            if str(p[config.PRODUCT_ID_FIELD]) not in names_vi]
    failures = {}
    for _ in range(config.NAME_VI_ROUNDS):
        failures = {}
        for start in range(0, len(todo), config.NAME_VI_BATCH_SIZE):
            batch = todo[start:start + config.NAME_VI_BATCH_SIZE]
            names = [name for _, name in batch]
            try:
                good, bad = parse_batch(names, translate(names))
            except (LLMUnavailableError, ValueError) as e:
                good, bad = {}, {i: f"lỗi gọi Gemini: {e}" for i in range(1, len(batch) + 1)}
            for i, name_vi in good.items():
                names_vi[batch[i - 1][0]] = name_vi
            for i, reason in bad.items():
                failures[batch[i - 1][0]] = reason
            after_batch(names_vi)
        todo = [item for item in todo if item[0] in failures]
        if not todo:
            break
    return failures
