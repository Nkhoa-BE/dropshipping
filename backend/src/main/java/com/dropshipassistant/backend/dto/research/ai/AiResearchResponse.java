package com.dropshipassistant.backend.dto.research.ai;

import com.dropshipassistant.backend.dto.research.SimilarProduct;

import java.math.BigDecimal;
import java.util.List;

/**
 * Response từ AI Service: POST /research/score (Contract C.1).
 * Điểm đọc vào BigDecimal để giữ nguyên giá trị gốc (ví dụ 46.199999999999996): kiểm tra khoảng 0–100
 * trên giá trị gốc, rồi mới làm tròn HALF_UP 2 chữ số khi lưu (bước 6b).
 */
public record AiResearchResponse(
        Long productId,
        BigDecimal competitivenessScore,
        List<SimilarProduct> similarProducts,
        BigDecimal overallScore
) {
}
