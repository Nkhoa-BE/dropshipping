package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;

import java.util.List;

/**
 * Request #42 (PUT thay thế toàn bộ, Contract A.9 dòng 11).
 * ruleCode KHÔNG bắt buộc nhưng phải có mặt trong record: nếu bỏ đi, Jackson lặng lẽ bỏ qua khi client gửi lên
 * và không phát hiện được việc cố đổi mã. Gửi khác mã hiện tại → 400; trùng mã hiện tại → cho qua.
 * active bắt buộc (Boolean để phân biệt "không gửi" với false). Kiểm tra nằm ở ComplianceRuleValidator.
 */
public record ComplianceRuleUpdateRequest(
        String ruleCode,
        String name,
        RuleType ruleType,
        List<String> keywords,
        List<String> fields,
        List<String> exceptions,
        RuleSeverity severity,
        String message,
        String legalReference,
        Boolean active
) {
}
