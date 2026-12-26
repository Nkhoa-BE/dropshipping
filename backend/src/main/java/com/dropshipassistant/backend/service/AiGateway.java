package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.function.Consumer;

/**
 * Điểm duy nhất để các service nghiệp vụ (Research, Content, Compliance) gọi AI Service.
 * Mỗi lượt gọi: bấm giờ → gọi client → kiểm tra nội dung phản hồi → ghi ĐÚNG 1 dòng ai_usage_logs.
 * Gom việc ghi log vào đây để không service nào quên ghi, và log phản ánh đúng kết quả người dùng nhận.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AiGateway {

    private final AiServiceClient aiServiceClient;
    private final AiUsageLogger aiUsageLogger;

    /** Gọi AI Service, không kiểm tra thêm nội dung phản hồi. */
    public <T> T call(Long userId, AiEndpoint endpoint, Object requestBody, Class<T> responseType) {
        return call(userId, endpoint, requestBody, responseType, response -> { });
    }

    /**
     * Gọi AI Service rồi chạy responseValidator trên phản hồi.
     * responseValidator ném AiServiceException.invalidResponse(...) khi phản hồi sai hợp đồng;
     * khi đó lượt gọi được ghi error_code = AI_INVALID_RESPONSE và người dùng nhận 502.
     * Lỗi không lường trước (lỗi lập trình phía Backend) ghi AI_SERVICE_ERROR để không đổ nhầm cho AI Service.
     */
    public <T> T call(Long userId, AiEndpoint endpoint, Object requestBody, Class<T> responseType,
                      Consumer<T> responseValidator) {
        long start = System.nanoTime();
        try {
            T response = aiServiceClient.post(endpoint, requestBody, responseType);
            responseValidator.accept(response);
            writeLog(userId, endpoint, true, null, start);
            return response;
        } catch (AiServiceException ex) {
            writeLog(userId, endpoint, false, ex.getLogCode(), start);
            throw ex;
        } catch (RuntimeException ex) {
            // Lỗi không lường trước khi xử lý phản hồi: vẫn ghi log và báo người dùng như lỗi AI (502)
            writeLog(userId, endpoint, false, "AI_SERVICE_ERROR", start);
            throw AiServiceException.error(ex);
        }
    }

    private void writeLog(Long userId, AiEndpoint endpoint, boolean success, String errorCode, long start) {
        int durationMs = (int) ((System.nanoTime() - start) / 1_000_000);
        try {
            aiUsageLogger.record(userId, endpoint.feature(), success, errorCode, durationMs);
        } catch (RuntimeException ex) {
            // Không để lỗi ghi log làm hỏng kết quả người dùng nhận; ghi ra log ứng dụng để còn tra cứu
            log.error("Không ghi được ai_usage_logs (user={}, feature={}, success={}, errorCode={})",
                    userId, endpoint.feature(), success, errorCode, ex);
        }
    }
}
