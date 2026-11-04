package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;
import com.fasterxml.jackson.annotation.JsonRawValue;

import java.time.LocalDateTime;

/**
 * Response #40–#42 (Contract A.9). keywords, fields, exceptions đã được validator chuẩn hóa và lưu dạng JSON,
 * nên trả thẳng chuỗi đã lưu (@JsonRawValue), không đọc ra rồi ghi lại.
 * exceptions lưu null khi rỗng → trả "[]"; fields null giữ null (= áp dụng cả 4 trường).
 */
public record ComplianceRuleResponse(
        Long id,
        String ruleCode,
        String name,
        RuleType ruleType,
        @JsonRawValue String keywords,
        @JsonRawValue String fields,
        @JsonRawValue String exceptions,
        RuleSeverity severity,
        String message,
        String legalReference,
        Boolean active,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    private static final String EMPTY_ARRAY = "[]";

    public static ComplianceRuleResponse from(ComplianceRule rule) {
        return new ComplianceRuleResponse(rule.getId(), rule.getRuleCode(), rule.getName(), rule.getRuleType(),
                rule.getKeywords(), rule.getFields(),
                rule.getExceptions() == null ? EMPTY_ARRAY : rule.getExceptions(),
                rule.getSeverity(), rule.getMessage(), rule.getLegalReference(), rule.getActive(),
                rule.getCreatedAt(), rule.getUpdatedAt());
    }
}
