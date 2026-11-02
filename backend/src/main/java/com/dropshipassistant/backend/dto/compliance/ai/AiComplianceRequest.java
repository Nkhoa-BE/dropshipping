package com.dropshipassistant.backend.dto.compliance.ai;

import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;

import java.util.List;

/**
 * Request gửi AI Service: POST /compliance/check (Contract C.3).
 * keywords, hashtags là mảng; Backend tách từ chuỗi lưu trong Content ở tầng service.
 */
public record AiComplianceRequest(
        Long contentId,
        String title,
        String description,
        List<String> keywords,
        List<String> hashtags,
        List<Rule> rules
) {
    /**
     * Một quy tắc đang bật. Không có name, legalReference vì Contract C.3 không gửi hai trường này.
     * fields = null nghĩa là áp dụng cho cả 4 trường, nên giữ null thay vì đổi thành mảng rỗng.
     */
    public record Rule(
            String ruleCode,
            RuleType ruleType,
            List<String> keywords,
            RuleSeverity severity,
            String message,
            List<String> fields,
            List<String> exceptions
    ) {
    }
}
