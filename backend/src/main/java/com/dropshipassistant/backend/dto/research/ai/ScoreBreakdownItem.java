package com.dropshipassistant.backend.dto.research.ai;

import java.math.BigDecimal;

/**
 * Một phần tử scoreBreakdown của /research/score (Contract V2.11 dòng 1, C.1): phần đóng góp của một thành phần
 * vào overallScore. Backend chỉ kiểm component, points, maxPoints (bảng "Backend xử lý phản hồi"); label, score,
 * weight, level do AI Service cam kết, Backend lưu nguyên.
 * Số đọc vào BigDecimal để khi ghi lại cột JSON giữ đúng giá trị AI trả (không qua double).
 */
public record ScoreBreakdownItem(
        String component,
        String label,
        BigDecimal score,
        BigDecimal weight,
        BigDecimal points,
        BigDecimal maxPoints,
        String level
) {
}
