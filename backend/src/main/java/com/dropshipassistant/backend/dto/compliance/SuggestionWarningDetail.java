package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.enums.RuleSeverity;

/**
 * Một cảnh báo trong response #61 (Contract V2.13, A.10): các trường như cảnh báo của #25 (kể cả severity do Backend
 * gắn) cộng khóa suggestion. suggestion = null khi AI Service không sửa được; khóa luôn có trong JSON trả về.
 * Không dùng chung WarningDetail để DTO của #25/#26 và dữ liệu đã lưu không đổi.
 */
public record SuggestionWarningDetail(
        String field,
        Integer itemIndex,
        String message,
        String ruleCode,
        String source,
        String matched,
        Integer start,
        Integer end,
        RuleSeverity severity,
        SuggestionItem suggestion
) {
    public static SuggestionWarningDetail of(WarningDetail d, SuggestionItem suggestion) {
        return new SuggestionWarningDetail(d.field(), d.itemIndex(), d.message(), d.ruleCode(), d.source(), d.matched(),
                d.start(), d.end(), d.severity(), suggestion);
    }
}
