"""Dịch mô tả sản phẩm tiếng Anh sang tiếng Việt bằng Gemini, mỗi lần gọi một lô mô tả (dùng chung phần chia lô và thử lại
với dịch tên: batch_translate.py). Mô tả tiếng Việt chỉ để hiển thị; Research và Content vẫn dùng mô tả tiếng Anh gốc."""
import json
import time

from pydantic import BaseModel, Field

from src import batch_translate, config
from src.content_generator import call_gemini, get_client
from src.name_translator import build_batch_input
from src.vietnamese_text import has_vietnamese_marks


class DescriptionTranslation(BaseModel):
    index: int = Field(description="Số thứ tự của mô tả gốc, giữ nguyên như đầu vào.")
    descriptionVi: str = Field(description="Mô tả sản phẩm bằng tiếng Việt CÓ DẤU đầy đủ.")


class DescriptionBatch(BaseModel):
    items: list[DescriptionTranslation]


def load_descriptions_vi():
    if not config.DESC_VI_PATH.exists():
        return {}
    return json.loads(config.DESC_VI_PATH.read_text(encoding="utf-8"))


def save_descriptions_vi(descriptions_vi):
    config.DESC_VI_PATH.parent.mkdir(parents=True, exist_ok=True)
    config.DESC_VI_PATH.write_text(
        json.dumps(descriptions_vi, ensure_ascii=False, indent=config.JSON_INDENT) + "\n", encoding="utf-8")


def description_problem(text_en, text_vi):
    """Lý do một bản dịch mô tả không dùng được, hoặc None nếu đạt."""
    if not text_vi:
        return "rỗng"
    if len(text_vi) > config.DESC_VI_MAX_CHARS:
        return f"dài {len(text_vi)} ký tự, tối đa {config.DESC_VI_MAX_CHARS}"
    if len(text_vi) < config.DESC_VI_MIN_RATIO * len(text_en.strip()):
        return f"ngắn {len(text_vi)} ký tự so với bản gốc {len(text_en.strip())} (có thể bị cắt bớt)"
    if text_vi.casefold() == text_en.strip().casefold():
        return "giữ nguyên tiếng Anh"
    if not has_vietnamese_marks(text_vi):
        return "không có chữ tiếng Việt có dấu"
    return None


def parse_batch(texts, items):
    """Ghép kết quả Gemini về từng mô tả gốc (xem batch_translate.parse_batch). Trả về (đạt, hỏng)."""
    return batch_translate.parse_batch(texts, items, lambda item: item.descriptionVi, description_problem, "mô tả")


def gemini_translate(texts):
    """Gọi Gemini (model chính, lỗi thì model dự phòng) cho một lô mô tả; trả về danh sách DescriptionTranslation."""
    system = config.DESC_VI_PROMPT_PATH.read_text(encoding="utf-8").format(max_chars=config.DESC_VI_MAX_CHARS)
    response = call_gemini(get_client(), build_batch_input(texts), time.monotonic() + config.DESC_VI_BUDGET_SECONDS,
                           system_instruction=system, schema=DescriptionBatch, temperature=config.DESC_VI_TEMPERATURE)
    if response.parsed is None:
        raise ValueError("Gemini không trả JSON đúng cấu trúc yêu cầu")
    return response.parsed.items


def translate_missing(products, descriptions_vi, translate=gemini_translate, after_batch=lambda descriptions_vi: None):
    """Dịch mô tả các sản phẩm chưa có trong descriptions_vi ({pid: mô tả Việt}, được cập nhật tại chỗ).
    Trả về {pid: lý do} của các mô tả vẫn chưa dịch được."""
    todo = [(str(p[config.PRODUCT_ID_FIELD]), p[config.CLEAN_DESCRIPTION_KEY]) for p in products
            if str(p[config.PRODUCT_ID_FIELD]) not in descriptions_vi]
    return batch_translate.run_batches(todo, descriptions_vi, translate, lambda item: item.descriptionVi, description_problem,
                                       "mô tả", config.DESC_VI_BATCH_SIZE, config.DESC_VI_ROUNDS, after_batch)
