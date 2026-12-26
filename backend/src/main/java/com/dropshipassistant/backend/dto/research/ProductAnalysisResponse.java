package com.dropshipassistant.backend.dto.research;

import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.fasterxml.jackson.annotation.JsonRawValue;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Response #17, #18 (Contract C.1, "Public #17, #18 trả về Frontend").
 * rank không lưu DB, service tính khi đọc (A.3) rồi truyền vào.
 * similarProducts do Backend tự ghi sau khi kiểm tra nên trả thẳng chuỗi JSON đã lưu (giống ComplianceCheckResponse).
 * V2.11 dòng 2: scoreBreakdown, explanations cũng trả thẳng JSON đã lưu, và LUÔN có mặt: cột NULL (chấm trước V2.11
 * hoặc AI Service tắt giải thích) thì ra "scoreBreakdown": null. Không đặt @JsonInclude(NON_NULL) ở đây.
 */
public record ProductAnalysisResponse(
        Long productId,
        BigDecimal competitivenessScore,
        @JsonRawValue String similarProducts,
        BigDecimal overallScore,
        long rank,
        LocalDateTime analyzedAt,
        @JsonRawValue String scoreBreakdown,
        @JsonRawValue String explanations
) {
    public static ProductAnalysisResponse from(ProductAnalysis analysis, long rank) {
        return new ProductAnalysisResponse(analysis.getProduct().getId(), analysis.getCompetitivenessScore(),
                analysis.getSimilarProducts(), analysis.getOverallScore(), rank, analysis.getAnalyzedAt(),
                analysis.getScoreBreakdown(), analysis.getExplanations());
    }
}
