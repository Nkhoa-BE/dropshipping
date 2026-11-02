package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.ComplianceCheck;
import com.dropshipassistant.backend.entity.enums.ComplianceStatus;
import com.fasterxml.jackson.annotation.JsonRawValue;

import java.time.LocalDateTime;

/**
 * Response của API #25 và từng phần tử của API #26 (Contract A.10).
 * warningDetails do Backend tự ghi từ dữ liệu đã kiểm tra nên trả thẳng chuỗi JSON đã lưu,
 * không phải đọc lại thành đối tượng rồi ghi ra lần nữa.
 */
public record ComplianceCheckResponse(
        Long id,
        Long contentId,
        ComplianceStatus status,
        @JsonRawValue String warningDetails,
        LocalDateTime checkedAt
) {
    public static ComplianceCheckResponse from(ComplianceCheck check) {
        return new ComplianceCheckResponse(check.getId(), check.getContent().getId(), check.getStatus(),
                check.getWarningDetails(), check.getCheckedAt());
    }
}
