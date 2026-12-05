package com.dropshipassistant.backend.dto.compliance.ai;

import com.dropshipassistant.backend.dto.compliance.WarningDetail;
import com.dropshipassistant.backend.entity.enums.ComplianceStatus;
import tools.jackson.databind.JsonNode;

import java.util.List;

/**
 * Response từ AI Service: POST /compliance/suggest (Contract V2.13, C.4) — như C.3, mỗi cảnh báo thêm khóa suggestion.
 * Kiểm tra dữ liệu đặt ở ComplianceSuggestionService (responseValidator của AiGateway).
 */
public record AiComplianceSuggestResponse(
        Long contentId,
        ComplianceStatus status,
        List<Detail> warningDetails
) {

    /**
     * Một cảnh báo. suggestion giữ dạng JsonNode để kiểm đúng bảng sai hợp đồng của #61:
     * - thiếu khóa → Java null (sai hợp đồng);
     * - "suggestion": null → NullNode (hợp lệ: không sửa được);
     * - object → kiểm text là chuỗi, start/end là số nguyên. Kiểu có sẵn (String, int) sẽ để Jackson tự ép
     *   số thành chuỗi hay 1.0 thành 1, không bắt được các lỗi đó.
     */
    public record Detail(
            String field,
            Integer itemIndex,
            String message,
            String ruleCode,
            String source,
            String matched,
            Integer start,
            Integer end,
            JsonNode suggestion
    ) {
        /** Phần giống C.3, để dùng lại bước kiểm tra của #25. severity do Backend gắn sau. */
        public WarningDetail toWarningDetail() {
            return new WarningDetail(field, itemIndex, message, ruleCode, source, matched, start, end, null);
        }
    }
}
