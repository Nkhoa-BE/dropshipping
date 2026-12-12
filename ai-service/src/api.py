from contextlib import asynccontextmanager

import logging

from fastapi import Body, Depends, FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from src import config
from src.api_auth import UnauthorizedError, require_api_key
from src.chat_service import ChatAssistant, ChatInputError, ChatUnavailableError
from src.compliance_checker import ComplianceInputError, check_content
from src.compliance_fixer import suggest
from src.content_generator import LLMUnavailableError
from src.product_guard import ProductProhibitedError
from src.content_service import ContentGenerationError, ContentInputError, ContentTypeError, generate
from src.research_scorer import ResearchInputError, ResearchScorer
from src.what_if import what_if

log = logging.getLogger("uvicorn.error")
_PROTECTED = [Depends(require_api_key)]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Thiếu khóa thì không khởi động: để trống sẽ biến thành máy chủ không cần xác thực.
    if not config.API_KEY:
        raise RuntimeError(f"Thiếu biến môi trường {config.API_KEY_ENV} (khóa dùng chung với Backend)")
    # Nạp model embedding và bộ tham chiếu một lần; lỗi dữ liệu làm máy chủ không khởi động được.
    scorer = ResearchScorer.load()
    log.info("Bộ tham chiếu %d sản phẩm | D lấy từ %s, khoảng %s | khoảng C (độ giống): %s",
             len(scorer._products), config.DEMAND_SOURCE, scorer.demand_range, scorer.competition_range)
    app.state.research_scorer = scorer
    # Chatbot là phần phụ: nạp lỗi thì chỉ /chat báo lỗi, các endpoint khác vẫn khởi động và chạy.
    try:
        app.state.chat = ChatAssistant.load(scorer)
    except Exception as e:
        log.exception("Không nạp được chatbot, /chat sẽ trả %s", config.API_CHAT_UNAVAILABLE_ERROR)
        app.state.chat = ChatUnavailableError(f"chatbot không khởi động được: {e}")
    yield


app = FastAPI(title=config.API_TITLE, version=config.API_VERSION, lifespan=lifespan)


def _error_response(status, error, message, rule_code=None):
    return JSONResponse(status_code=status, content={"error": error, "message": message, "ruleCode": rule_code})


def _invalid_input(message, rule_code=None):
    return _error_response(config.API_INVALID_INPUT_STATUS, config.API_INVALID_INPUT_ERROR, message, rule_code)


@app.exception_handler(UnauthorizedError)
def _on_unauthorized(_request: Request, e: UnauthorizedError):
    return _error_response(config.API_UNAUTHORIZED_STATUS, config.API_UNAUTHORIZED_ERROR, str(e))


@app.exception_handler(ComplianceInputError)
def _on_compliance_input_error(_request: Request, e: ComplianceInputError):
    return _invalid_input(str(e), e.rule_code)


@app.exception_handler(ResearchInputError)
def _on_research_input_error(_request: Request, e: ResearchInputError):
    return _invalid_input(str(e))


@app.exception_handler(ChatInputError)
def _on_chat_input_error(_request: Request, e: ChatInputError):
    return _invalid_input(str(e))


@app.exception_handler(ChatUnavailableError)
def _on_chat_unavailable(_request: Request, e: ChatUnavailableError):
    return _error_response(config.API_CHAT_UNAVAILABLE_STATUS, config.API_CHAT_UNAVAILABLE_ERROR, str(e))


@app.exception_handler(ContentInputError)
def _on_content_input_error(_request: Request, e: ContentInputError):
    return _invalid_input(str(e))


@app.exception_handler(ContentTypeError)
def _on_content_type_error(_request: Request, e: ContentTypeError):
    return _error_response(config.API_UNSUPPORTED_CONTENT_TYPE_STATUS, config.API_UNSUPPORTED_CONTENT_TYPE_ERROR, str(e))


@app.exception_handler(ProductProhibitedError)
def _on_product_prohibited(_request: Request, e: ProductProhibitedError):
    return _error_response(config.API_PRODUCT_PROHIBITED_STATUS, config.API_PRODUCT_PROHIBITED_ERROR, str(e), e.rule_code)


@app.exception_handler(ContentGenerationError)
def _on_content_generation_error(_request: Request, e: ContentGenerationError):
    return _error_response(config.API_CONTENT_FAILED_STATUS, config.API_CONTENT_FAILED_ERROR, str(e))


@app.exception_handler(LLMUnavailableError)
def _on_llm_unavailable(_request: Request, e: LLMUnavailableError):
    return _error_response(config.API_LLM_UNAVAILABLE_STATUS, config.API_LLM_UNAVAILABLE_ERROR, str(e))


@app.exception_handler(RequestValidationError)
def _on_request_validation_error(_request: Request, e: RequestValidationError):
    return _invalid_input("body phải là một đối tượng JSON hợp lệ")


@app.exception_handler(HTTPException)
async def _on_http_exception(request: Request, e: HTTPException):
    if e.status_code == config.API_UNREADABLE_BODY_STATUS:
        return _invalid_input("body không đọc được, cần JSON mã hóa UTF-8")
    return await http_exception_handler(request, e)    # 404, 405...: giữ cách trả mặc định


# Nhận dict thô thay vì mô hình Pydantic: việc kiểm tra từng quy tắc do check_content làm,
# để lỗi luôn kèm đúng ruleCode như Contract V2.2 yêu cầu.
@app.post(config.API_COMPLIANCE_PATH, dependencies=_PROTECTED)
def compliance_check(request: dict = Body(...)):
    return check_content(request)


@app.post(config.API_COMPLIANCE_SUGGEST_PATH, dependencies=_PROTECTED)
def compliance_suggest(request: dict = Body(...)):
    return suggest(request)


@app.post(config.API_RESEARCH_PATH, dependencies=_PROTECTED)
def research_score(http_request: Request, payload: dict = Body(...)):
    return http_request.app.state.research_scorer.score(payload)


@app.post(config.API_WHATIF_PATH, dependencies=_PROTECTED)
def research_what_if(http_request: Request, payload: dict = Body(...)):
    return what_if(http_request.app.state.research_scorer, payload)


@app.post(config.API_CONTENT_PATH, dependencies=_PROTECTED)
def content_generate(payload: dict = Body(...)):
    return generate(payload)


@app.post(config.API_CHAT_PATH, dependencies=_PROTECTED)
def chat(http_request: Request, payload: dict = Body(...)):
    assistant = http_request.app.state.chat
    if isinstance(assistant, ChatUnavailableError):
        raise assistant
    return assistant.answer(payload)
