package com.dropshipassistant.backend.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum ErrorCode {

    VALIDATION_ERROR(HttpStatus.BAD_REQUEST),
    INVALID_STATE(HttpStatus.BAD_REQUEST),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED),
    FORBIDDEN(HttpStatus.FORBIDDEN),
    ACCOUNT_LOCKED(HttpStatus.FORBIDDEN),
    NOT_FOUND(HttpStatus.NOT_FOUND),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED),
    CONFLICT(HttpStatus.CONFLICT),
    TOO_MANY_ATTEMPTS(HttpStatus.TOO_MANY_REQUESTS),
    // V2.5 dòng 10: AI Service từ chối sinh nội dung cho sản phẩm thuộc nhóm cấm. Dùng valueOf(422) vì tên hằng
    // 422 trong HttpStatus đã đổi giữa các bản Spring (UNPROCESSABLE_ENTITY → UNPROCESSABLE_CONTENT)
    PRODUCT_PROHIBITED(HttpStatus.valueOf(422)),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR),
    AI_SERVICE_ERROR(HttpStatus.BAD_GATEWAY),
    AI_SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE);

    private final HttpStatus httpStatus;

    ErrorCode(HttpStatus httpStatus) {
        this.httpStatus = httpStatus;
    }
}
