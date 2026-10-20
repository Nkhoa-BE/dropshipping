import re
from google import genai
from google.genai import types

from src.content_validator import validate_content
from src import config
from src.content_schema import ProductContent

_client = genai.Client(api_key=config.LLM_API_KEY)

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
    response = _client.models.generate_content(
        model=config.LLM_MODEL,
        contents=build_user_input(product, feedback),
        config=types.GenerateContentConfig(
            system_instruction=load_system_prompt(),
            response_mime_type="application/json",
            response_schema=ProductContent,
            temperature=config.CONTENT_TEMPERATURE,
        ),
    )
    content = response.parsed.model_dump()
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
        in_source = any(re.search(rf"\b{t}\b", source) for t in en_terms)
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