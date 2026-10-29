package com.dropshipassistant.backend.client;

import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import lombok.Getter;

/**
 * Lỗi khi gọi AI Service. Kế thừa BusinessException nên GlobalExceptionHandler trả đúng 502/503
 * cho người dùng; logCode là mã ghi vào ai_usage_logs.error_code (Contract V2.4, mục A.3).
 */
@Getter
public class AiServiceException extends BusinessException {

    /** AI_UNAUTHORIZED, AI_SERVICE_ERROR hoặc AI_SERVICE_UNAVAILABLE. */
    private final String logCode;

    private AiServiceException(ErrorCode errorCode, String logCode, String message, Throwable cause) {
        super(errorCode, message);
        this.logCode = logCode;
        if (cause != null) {
            initCause(cause);
        }
    }

    /** AI Service trả 401: thiếu hoặc sai X-Internal-Api-Key. Người dùng nhận 502. */
    public static AiServiceException unauthorized(Throwable cause) {
        return new AiServiceException(ErrorCode.AI_SERVICE_ERROR, "AI_UNAUTHORIZED",
                "Dịch vụ AI đang gặp sự cố, vui lòng thử lại sau", cause);
    }

    /** AI Service trả lỗi khác hoặc dữ liệu sai hợp đồng. Người dùng nhận 502. */
    public static AiServiceException error(Throwable cause) {
        return new AiServiceException(ErrorCode.AI_SERVICE_ERROR, "AI_SERVICE_ERROR",
                "Dịch vụ AI đang gặp sự cố, vui lòng thử lại sau", cause);
    }

    /** Không kết nối được hoặc quá thời gian chờ. Người dùng nhận 503. */
    public static AiServiceException unavailable(Throwable cause) {
        return new AiServiceException(ErrorCode.AI_SERVICE_UNAVAILABLE, "AI_SERVICE_UNAVAILABLE",
                "Không kết nối được dịch vụ AI, vui lòng thử lại sau", cause);
    }
}
