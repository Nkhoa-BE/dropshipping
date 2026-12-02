package com.dropshipassistant.backend.dto.research.ai;

import com.dropshipassistant.backend.dto.research.SimilarProduct;

import java.math.BigDecimal;
import java.util.List;

/**
 * Response từ AI Service: POST /research/score (Contract C.1).
 * Điểm đọc vào BigDecimal để giữ nguyên giá trị gốc (ví dụ 46.199999999999996): kiểm tra khoảng 0–100
 * trên giá trị gốc, rồi mới làm tròn HALF_UP 2 chữ số khi lưu (bước 6b).
 * V2.11 dòng 1: scoreBreakdown, explanations tùy chọn và luôn đi cùng nhau; AI Service tắt giải thích thì cả hai null.
 * Thiếu khóa và khóa có giá trị null đều đọc thành null, Contract coi hai trường hợp như nhau ("không có").
 */
public record AiResearchResponse(
        Long productId,
        BigDecimal competitivenessScore,
        List<SimilarProduct> similarProducts,
        BigDecimal overallScore,
        List<ScoreBreakdownItem> scoreBreakdown,
        List<String> explanations
) {
    /** Response không có phần giải thích (AI Service tắt RESEARCH_INCLUDE_EXPLANATION, hoặc trước V2.11). */
    public AiResearchResponse(Long productId, BigDecimal competitivenessScore, List<SimilarProduct> similarProducts,
                              BigDecimal overallScore) {
        this(productId, competitivenessScore, similarProducts, overallScore, null, null);
    }
}
