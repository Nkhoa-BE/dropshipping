from src import config
from src.content_generator import generate_validated
from src.content_input_guard import ensure_product_allowed
from src.request_fields import read_text


class ContentInputError(Exception):
    """Request không hợp lệ (ứng với HTTP 422)."""


class ContentTypeError(Exception):
    """contentType không được hỗ trợ (ứng với HTTP 400, Contract V2.3 mục C.2)."""


class ContentGenerationError(Exception):
    """Gemini trả nội dung nhưng sau mọi lần thử vẫn không đạt kiểm tra (ứng với HTTP 502)."""


def parse_request(request):
    """Kiểm tra request của POST /content/generate (Contract V2.3) và dựng dữ liệu sản phẩm cho bộ sinh nội dung.
    productId không tham gia sinh nội dung và không có trong response nên không kiểm."""
    if not isinstance(request, dict):
        raise ContentInputError("body phải là một đối tượng JSON")
    content_type = request.get("contentType", config.CONTENT_TYPE_DEFAULT)
    if content_type not in config.CONTENT_TYPES:
        raise ContentTypeError(f"contentType chỉ nhận {config.CONTENT_TYPES}, đang là {content_type!r}")
    if request.get("category") is not None and not isinstance(request["category"], str):
        raise ContentInputError("category phải là chuỗi hoặc null")
    return {
        config.NAME_FIELD: read_text(request, "name", True, ContentInputError),
        config.CATEGORY_NAME_FIELD: read_text(request, "category", False, ContentInputError),
        config.CLEAN_DESCRIPTION_KEY: read_text(request, "description", False, ContentInputError),
    }


def generate(request):
    """Sinh nội dung đăng bán cho một sản phẩm người dùng và trả về response của POST /content/generate.
    Ném ProductProhibitedError (từ content_input_guard) khi sản phẩm thuộc nhóm cấm,
    LLMUnavailableError (từ content_generator) khi không gọi được Gemini."""
    product = parse_request(request)
    ensure_product_allowed(product)          # sản phẩm cấm thì từ chối ngay, không gọi Gemini
    result = generate_validated(product)
    if result["errors"] or not result["content"]:
        raise ContentGenerationError(
            f"sau {result['attempts']} lần thử nội dung vẫn không đạt kiểm tra: {'; '.join(result['errors'])}")
    content = result["content"]
    return {
        "title": content["title"],
        "description": content["description"],
        "keywords": content["keywords"],
        "hashtags": content["hashtags"],
        "missingInfo": content["missing_info"],
    }
