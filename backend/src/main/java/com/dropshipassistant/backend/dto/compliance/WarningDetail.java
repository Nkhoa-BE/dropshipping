package com.dropshipassistant.backend.dto.compliance;

/**
 * Một cảnh báo tuân thủ, đúng cấu trúc phần tử warningDetails[] ở Contract C.3.
 * Dùng chung cho response của AI Service và dữ liệu lưu vào compliance_checks.warning_details.
 * itemIndex, ruleCode, matched, start, end có thể null (xem C.3) nên dùng kiểu bao (Integer).
 */
public record WarningDetail(
        String field,
        Integer itemIndex,
        String message,
        String ruleCode,
        String source,
        String matched,
        Integer start,
        Integer end
) {
}
