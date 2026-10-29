package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;

import java.util.List;

/**
 * Dữ liệu một quy tắc tuân thủ, cùng định dạng request của API #41 (Contract A.9).
 * Dùng chung cho seeder (đọc từ file JSON) và API Admin tạo quy tắc (làm sau).
 * Việc kiểm tra hợp lệ nằm ở ComplianceRuleValidator để hai nơi dùng cùng một bộ quy tắc.
 */
public record ComplianceRuleRequest(
        String ruleCode,
        String name,
        RuleType ruleType,
        List<String> keywords,
        List<String> fields,
        List<String> exceptions,
        RuleSeverity severity,
        String message,
        String legalReference
) {
}
