from fastapi import Body, FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from src import config
from src.compliance_checker import ComplianceInputError, check_content

app = FastAPI(title=config.API_TITLE, version=config.API_VERSION)


def _invalid_input(message, rule_code=None):
    return JSONResponse(
        status_code=config.API_INVALID_INPUT_STATUS,
        content={"error": config.API_INVALID_INPUT_ERROR, "message": message, "ruleCode": rule_code},
    )


@app.exception_handler(ComplianceInputError)
def _on_compliance_input_error(_request: Request, e: ComplianceInputError):
    return _invalid_input(str(e), e.rule_code)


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
@app.post(config.API_COMPLIANCE_PATH)
def compliance_check(request: dict = Body(...)):
    return check_content(request)
