package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.AiUsageLog;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.repository.AiUsageLogRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ghi một dòng ai_usage_logs (Contract A.3, Nhật ký dùng AI).
 * Chạy trong transaction RIÊNG (REQUIRES_NEW): khi AI lỗi, service nghiệp vụ ném ngoại lệ và rollback
 * transaction của nó, nhưng dòng log vẫn được lưu — đúng yêu cầu "ghi cả khi lỗi".
 * Tách thành bean riêng vì @Transactional chỉ có hiệu lực khi gọi qua proxy từ bean khác.
 */
@Component
@RequiredArgsConstructor
public class AiUsageLogger {

    private final AiUsageLogRepository aiUsageLogRepository;
    private final UserRepository userRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(Long userId, AiFeature feature, boolean success, String errorCode, int durationMs) {
        AiUsageLog log = AiUsageLog.builder()
                .user(userRepository.getReferenceById(userId))
                .feature(feature)
                .success(success)
                .errorCode(success ? null : errorCode)
                .durationMs(durationMs)
                .build();
        aiUsageLogRepository.save(log);
    }
}
