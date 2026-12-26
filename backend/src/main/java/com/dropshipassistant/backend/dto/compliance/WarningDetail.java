package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.enums.RuleSeverity;

/**
 * Một cảnh báo tuân thủ, đúng cấu trúc phần tử warningDetails[] ở Contract C.3.
 * Dùng chung cho response của AI Service và dữ liệu lưu vào compliance_checks.warning_details.
 * itemIndex, ruleCode, matched, start, end có thể null (xem C.3) nên dùng kiểu bao (Integer).
 * severity (V2.4 dòng 14–15): AI Service KHÔNG gửi; Backend gắn lúc kiểm tra (#25) rồi lưu cùng cảnh báo,
 * nên lịch sử giữ đúng mức tại thời điểm đó dù Admin sửa quy tắc sau này. Bản ghi cũ trước V2.4 không có trường này.
 */
public record WarningDetail(
        String field,
        Integer itemIndex,
        String message,
        String ruleCode,
        String source,
        String matched,
        Integer start,
        Integer end,
        RuleSeverity severity
) {
    /** Bản sao với severity do Backend gắn (record bất biến). */
    public WarningDetail withSeverity(RuleSeverity value) {
        return new WarningDetail(field, itemIndex, message, ruleCode, source, matched, start, end, value);
    }
}
