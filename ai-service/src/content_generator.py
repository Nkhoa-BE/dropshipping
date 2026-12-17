import logging
import re
import time

import httpx
from google import genai
from google.genai import errors, types

from src.content_compliance_check import check_against_rules
from src.content_validator import validate_content
from src import config
from src.content_schema import ProductContent

_client = None
_cooldown_until = {}      # model -> thời điểm (time.monotonic) được thử lại sau khi vừa lỗi
log = logging.getLogger("uvicorn.error")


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


def is_transient(error: Exception) -> bool:
    """Gemini quá tải hoặc quá thời hạn (503, 504, hết thời gian chờ phía ta): gọi lại có thể thành công.
    Hết hạn mức (429), thiếu khóa, mất kết nối thì gọi lại ngay không giúp được gì."""
    if isinstance(error, errors.ServerError):
        return error.code in config.LLM_TRANSIENT_STATUS_CODES
    return isinstance(error, httpx.TimeoutException)


class ModelCallFailed(Exception):
    """Một model Gemini lỗi (hết hạn mức, quá tải, quá thời gian, không có model...): đáng thử model còn lại."""


def configured_models():
    """Model chính rồi các model dự phòng theo thứ tự ghi trong cấu hình, bỏ mục rỗng và trùng."""
    fallbacks = (m.strip() for m in (config.LLM_FALLBACK_MODEL or "").split(config.LLM_FALLBACK_SEPARATOR))
    return list(dict.fromkeys(m for m in (config.LLM_MODEL, *fallbacks) if m))


def model_order():
    """Thứ tự thử: model chính rồi các model dự phòng (bỏ trùng). Model vừa lỗi và còn đang nghỉ xếp cuối, vẫn được thử
    nếu các model khác cũng lỗi."""
    models = configured_models()
    now = time.monotonic()
    ready = [m for m in models if _cooldown_until.get(m, 0) <= now]
    return ready + [m for m in models if m not in ready]


def call_gemini(client, contents: str, deadline: float, system_instruction=None, schema=None, temperature=None):
    """Gọi Gemini bằng model chính; model đó lỗi thì chuyển sang model dự phòng kế tiếp ngay trong cùng yêu cầu. Mọi model
    cùng lỗi (hoặc hết ngân sách thời gian) mới ném LLMUnavailableError, kèm lỗi của từng model đã gọi.
    system_instruction, schema, temperature bỏ trống thì dùng của Content; việc khác (như dịch tên) truyền của riêng mình."""
    failures = []
    order = model_order()
    for i, model in enumerate(order):
        try:
            return call_model(client, model, contents, deadline, last_model=(i == len(order) - 1),
                              system_instruction=system_instruction, schema=schema, temperature=temperature)
        except LLMUnavailableError as e:       # hết ngân sách: giữ cả lỗi của các model đã gọi trước đó
            raise LLMUnavailableError("; ".join([*failures, str(e)])) from e
        except ModelCallFailed as e:
            failures.append(f"{model}: {e}")
            _cooldown_until[model] = time.monotonic() + config.LLM_FAILOVER_COOLDOWN_SECONDS
            if i + 1 < len(order):
                log.warning("Gemini %s lỗi (%s), chuyển sang %s", model, e, order[i + 1])
    raise LLMUnavailableError("; ".join(failures))


def call_model(client, model: str, contents: str, deadline: float, last_model: bool = True,
               system_instruction=None, schema=None, temperature=None):
    """Gọi một model Gemini. Lỗi tạm thời (503, 504, quá thời gian) được gọi lại một lần nếu đây là model cuối cùng;
    còn model khác để chuyển sang thì bỏ ngay, không tốn thời gian chờ. Thời hạn mỗi lần gọi không vượt phần ngân sách
    còn lại đến deadline (time.monotonic), để cả request nằm dưới thời gian chờ của Backend."""
    for call in range(1, config.LLM_MAX_CALLS_PER_ATTEMPT + 1):
        remaining = deadline - time.monotonic()
        if remaining < config.LLM_MIN_CALL_SECONDS:
            raise LLMUnavailableError("hết ngân sách thời gian của yêu cầu")
        timeout_ms = int(min(config.LLM_TIMEOUT_SECONDS, remaining) * 1000)
        try:
            return client.models.generate_content(
                model=model,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction or load_system_prompt(),
                    response_mime_type="application/json",
                    response_schema=schema or ProductContent,
                    temperature=config.CONTENT_TEMPERATURE if temperature is None else temperature,
                    http_options=types.HttpOptions(timeout=timeout_ms),
                ),
            )
        except (errors.APIError, httpx.HTTPError) as e:
            if not last_model or call == config.LLM_MAX_CALLS_PER_ATTEMPT or not is_transient(e):
                raise ModelCallFailed(f"{type(e).__name__}: {str(e)[:200]}") from e
            time.sleep(config.LLM_RETRY_WAIT_SECONDS)


def generate_content(product: dict, feedback: list[str] | None = None, deadline: float | None = None) -> dict:
    client = get_client()
    if deadline is None:
        deadline = time.monotonic() + config.CONTENT_TOTAL_BUDGET_SECONDS
    response = call_gemini(client, build_user_input(product, feedback), deadline)
    if response.parsed is None:
        raise ValueError("Gemini không trả JSON đúng cấu trúc yêu cầu")
    content = response.parsed.model_dump()
    # Backend không tự sửa dữ liệu AI trả về (Contract V2.4, A.11), nên bỏ khoảng trắng hai đầu ở đây.
    content["title"] = content["title"].strip()
    content["description"] = content["description"].strip()
    content["keywords"] = [k.strip() for k in content["keywords"]]
    content["hashtags"] = derive_hashtags(content["keywords"])
    return content


def source_text(product: dict) -> str:
    return " ".join(str(product.get(f, "")) for f in config.CONTENT_INPUT_FIELDS).lower()


def check_gender_claims(content: dict, product: dict) -> list[str]:
    source = source_text(product)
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


def check_unsupported_terms(content: dict, product: dict) -> list[str]:
    source = source_text(product)
    text = " ".join([content["title"], content["description"], *content["keywords"]]).lower()
    errors = []
    for vi_word, en_terms in config.CONTENT_UNSUPPORTED_TERMS.items():
        in_content = re.search(rf"\b{vi_word}\b", text)
        in_source = any(re.search(rf"\b{t}\b", source) for t in [vi_word, *en_terms])
        if in_content and not in_source:
            errors.append(
                f'Có từ "{vi_word}" nhưng dữ liệu không nêu. Bỏ từ này, chỉ viết thông tin có trong dữ liệu.'
            )
    return errors


def check_color_codes(content: dict) -> list[str]:
    text = " ".join([content["title"], content["description"], *content["keywords"]])
    codes = sorted(set(re.findall(config.CONTENT_COLOR_CODE_PATTERN, text)))
    return [f'"{c}" là mã kiểu, không phải tên màu. Bỏ mã này.' for c in codes]


def generate_validated(product: dict, trace: list | None = None) -> dict:
    """trace (tùy chọn, dùng khi đánh giá): truyền một list thì mỗi lần thử được ghi thêm {attempt, errors, warnings}.
    Không truyền thì hàm chạy y như cũ."""
    feedback = None
    deadline = time.monotonic() + config.CONTENT_TOTAL_BUDGET_SECONDS   # chung cho mọi lần thử của request này
    for attempt in range(1, config.CONTENT_MAX_ATTEMPTS + 1):
        try:
            content = generate_content(product, feedback, deadline)
        except ValueError as e:
            feedback = [str(e)]
            last = {"content": None, "errors": feedback, "warnings": []}
            if trace is not None:
                trace.append({"attempt": attempt, "errors": list(feedback), "warnings": []})
            continue
        errors, warnings = validate_content(content, source_text(product))
        errors += check_gender_claims(content, product)
        errors += check_color_codes(content)
        rule_hard, rule_soft = check_against_rules(content)
        errors += rule_hard
        # Lỗi mềm (tính từ không có nguồn, luật Compliance mức WARNING): thử lại kèm góp ý, nhưng ở lần cuối thì
        # chấp nhận và ghi cảnh báo thay vì trả 502.
        soft = check_unsupported_terms(content, product) + rule_soft
        if soft and not errors and attempt == config.CONTENT_MAX_ATTEMPTS:
            warnings, soft = warnings + soft, []
        errors += soft
        last = {"content": content, "errors": errors, "warnings": warnings}
        if trace is not None:
            trace.append({"attempt": attempt, "errors": list(errors), "warnings": list(warnings)})
        if not errors:
            break
        feedback = errors
    last["attempts"] = attempt
    return last