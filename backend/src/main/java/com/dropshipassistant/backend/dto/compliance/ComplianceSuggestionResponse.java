package com.dropshipassistant.backend.dto.compliance;

import com.dropshipassistant.backend.entity.enums.ComplianceStatus;

import java.util.List;

/**
 * Response 200 của #61 (Contract V2.13, A.10). Không có id, checkedAt vì gợi ý không được lưu thành ComplianceCheck.
 */
public record ComplianceSuggestionResponse(
        Long contentId,
        ComplianceStatus status,
        List<SuggestionWarningDetail> warningDetails
) {
}
