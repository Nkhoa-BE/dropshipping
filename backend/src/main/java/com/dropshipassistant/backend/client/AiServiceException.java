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

    /** AI_UNAUTHORIZED, AI_SERVICE_ERROR, AI_INVALID_RESPONSE, AI_SERVICE_UNAVAILABLE hoặc PRODUCT_PROHIBITED. */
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

    /** AI Service trả lỗi HTTP khác 401 (4xx/5xx), hoặc lỗi không lường trước. Người dùng nhận 502. */
    public static AiServiceException error(Throwable cause) {
        return new AiServiceException(ErrorCode.AI_SERVICE_ERROR, "AI_SERVICE_ERROR",
                "Dịch vụ AI đang gặp sự cố, vui lòng thử lại sau", cause);
    }

    /**
     * AI Service trả 200 nhưng dữ liệu sai hợp đồng: rỗng, JSON không đọc được, hoặc không qua bước kiểm tra
     * (ví dụ điểm ngoài 0–100, nội dung sai quy tắc A.11). Người dùng vẫn nhận 502 AI_SERVICE_ERROR;
     * mã riêng chỉ ghi vào ai_usage_logs để phân biệt với AI báo lỗi HTTP.
     */
    public static AiServiceException invalidResponse(Throwable cause) {
        return new AiServiceException(ErrorCode.AI_SERVICE_ERROR, "AI_INVALID_RESPONSE",
                "Dịch vụ AI đang gặp sự cố, vui lòng thử lại sau", cause);
    }

    /**
     * V2.5 dòng 10 (chỉ C.2): AI Service trả 422 PRODUCT_PROHIBITED. Người dùng nhận 422 kèm nguyên message của
     * AI Service (nêu luật và cụm từ trúng) để biết đúng lý do, thay vì "Dịch vụ AI gặp sự cố".
     * Đây là lỗi do dữ liệu sản phẩm chứ không phải AI hỏng, nhưng vẫn ghi ai_usage_logs (success = false)
     * vì AI Service đã được gọi; error_code riêng giúp thống kê Admin không tính nhầm vào lỗi hệ thống.
     */
    public static AiServiceException productProhibited(String message, Throwable cause) {
        return new AiServiceException(ErrorCode.PRODUCT_PROHIBITED, "PRODUCT_PROHIBITED", message, cause);
    }

    /** Không kết nối được, quá thời gian chờ, hoặc AI Service trả 503 (Gemini không phản hồi). Người dùng nhận 503. */
    public static AiServiceException unavailable(Throwable cause) {
        return new AiServiceException(ErrorCode.AI_SERVICE_UNAVAILABLE, "AI_SERVICE_UNAVAILABLE",
                "Không kết nối được dịch vụ AI, vui lòng thử lại sau", cause);
    }
}
