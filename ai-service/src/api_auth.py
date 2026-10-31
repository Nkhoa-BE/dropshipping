import hmac

from fastapi import Security
from fastapi.security import APIKeyHeader

from src import config

# Khai báo bằng APIKeyHeader để trang /docs có nút Authorize; việc từ chối vẫn do UnauthorizedError làm
# (auto_error=False) nên khuôn lỗi 401 giữ như cũ.
_api_key_header = APIKeyHeader(name=config.API_KEY_HEADER, auto_error=False)


class UnauthorizedError(Exception):
    """Thiếu hoặc sai khóa giữa Backend và AI Service (ứng với HTTP 401)."""


def require_api_key(key: str | None = Security(_api_key_header)):
    expected = config.API_KEY
    if not key or not expected or not hmac.compare_digest(key.encode("utf-8"), expected.encode("utf-8")):
        raise UnauthorizedError(f"thiếu hoặc sai khóa trong header {config.API_KEY_HEADER}")
