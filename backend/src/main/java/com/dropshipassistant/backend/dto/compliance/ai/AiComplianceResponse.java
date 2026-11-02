package com.dropshipassistant.backend.dto.compliance.ai;

import com.dropshipassistant.backend.dto.compliance.WarningDetail;
import com.dropshipassistant.backend.entity.enums.ComplianceStatus;

import java.util.List;

/**
 * Response từ AI Service: POST /compliance/check (Contract C.3).
 * Việc kiểm tra dữ liệu trả về (status khác null, contentId khớp, warningDetails khác null)
 * đặt ở tầng service, truyền vào AiGateway dưới dạng responseValidator.
 */
public record AiComplianceResponse(
        Long contentId,
        ComplianceStatus status,
        List<WarningDetail> warningDetails
) {
}
