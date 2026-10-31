import re

import httpx
from google import genai
from google.genai import errors, types

from src.content_validator import validate_content
from src import config
from src.content_schema import ProductContent

_client = None


class LLMUnavailableError(Exception):
    """Không gọi được Gemini: thiếu khóa, hết hạn mức, lỗi mạng hoặc quá thời gian chờ (ứng với HTTP 503)."""


def get_client():
    # Tạo khi cần dùng để ứng dụng vẫn khởi động được khi chưa có khóa Gemini (Compliance, Research không cần).
    global _client
    if _client is None:
        if not config.LLM_API_KEY:
            raise LLMUnavailableError(f"thiếu biến môi trường {config.LLM_API_KEY_ENV}")
        _client = genai.Client(
            api_key=config.LLM_API_KEY,
            http_options=types.HttpOptions(timeout=int(config.LLM_TIMEOUT_SECONDS * 1000)),
        )
    return _client


def load_system_prompt() -> str:
    template = config.CONTENT_PROMPT_PATH.read_text(encoding="utf-8")
    limits = config.CONTENT_LIMITS[config.CONTENT_PLATFORM]
    kw_min, kw_max = config.CONTENT_KEYWORDS_RANGE
    ht_min, ht_max = config.CONTENT_HASHTAGS_RANGE
    return template.format(
        **limits,
        kw_min=kw_min, kw_max=kw_max,
        ht_min=ht_min, ht_max=ht_max,
    )


def build_user_input(product: dict, feedback: list[str] | None = None) -> str:
    lines = [
        f"{field}: {product[field]}"
        for field in config.CONTENT_INPUT_FIELDS
        if product.get(field)
    ]
    if feedback:
        lines.append("\nKết quả lần trước có lỗi, hãy viết lại và sửa các lỗi sau:")
        lines.extend(f"- {e}" for e in feedback)
    return "\n".join(lines)


def derive_hashtags(keywords: list[str]) -> list[str]:
    _, ht_max = config.CONTENT_HASHTAGS_RANGE
    tags = []
    for k in keywords:
        tag = "#" + k.replace(" ", "")
        if tag not in tags:
            tags.append(tag)
    return tags[:ht_max]


def generate_content(product: dict, feedback: list[str] | None = None) -> dict:
    client = get_client()
    try:
        response = client.models.generate_content(
            model=config.LLM_MODEL,
            contents=build_user_input(product, feedback),
            config=types.GenerateContentConfig(
                system_instruction=load_system_prompt(),
                response_mime_type="application/json",
                response_schema=ProductContent,
                temperature=config.CONTENT_TEMPERATURE,
            ),
        )
    except (errors.APIError, httpx.HTTPError) as e:
        raise LLMUnavailableError(f"{type(e).__name__}: {e}") from e
    if response.parsed is None:
        raise ValueError("Gemini không trả JSON đúng cấu trúc yêu cầu")
    content = response.parsed.model_dump()
    # Backend không tự sửa dữ liệu AI trả về (Contract V2.4, A.11), nên bỏ khoảng trắng hai đầu ở đây.
    content["title"] = content["title"].strip()
    content["description"] = content["description"].strip()
    content["keywords"] = [k.strip() for k in content["keywords"]]
    content["hashtags"] = derive_hashtags(content["keywords"])
    return content


def check_gender_claims(content: dict, product: dict) -> list[str]:
    source = " ".join(
        str(product.get(f, "")) for f in config.CONTENT_INPUT_FIELDS
    ).lower()
    if any(t in source for t in config.CONTENT_UNISEX_TERMS):
        return []
    text = " ".join(
        [content["title"], content["description"], *content["keywords"]]
    ).lower()
    errors = []
    for vi_word, en_terms in config.CONTENT_GENDER_TERMS.items():
        in_content = re.search(rf"\b{vi_word}\b", text)
        # Dữ liệu CJ viết tiếng Anh (women, men...), dữ liệu người dùng nhập có thể đã viết "nữ", "nam".
        in_source = any(re.search(rf"\b{t}\b", source) for t in [vi_word, *en_terms])
        if in_content and not in_source:
            errors.append(
                f'Có từ "{vi_word}" nhưng dữ liệu không nêu giới tính. Bỏ từ này.'
            )
    return errors


def generate_validated(product: dict) -> dict:
    feedback = None
    for attempt in range(1, config.CONTENT_MAX_ATTEMPTS + 1):
        try:
            content = generate_content(product, feedback)
        except ValueError as e:
            feedback = [str(e)]
            last = {"content": None, "errors": feedback, "warnings": []}
            continue
        errors, warnings = validate_content(content)
        errors += check_gender_claims(content, product)
        last = {"content": content, "errors": errors, "warnings": warnings}
        if not errors:
            break
        feedback = errors
    last["attempts"] = attempt
    return last