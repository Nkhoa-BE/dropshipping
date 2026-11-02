package com.dropshipassistant.backend.dto.research;

import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.fasterxml.jackson.annotation.JsonRawValue;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Response #17, #18 (Contract C.1, "Public #17, #18 trả về Frontend").
 * rank không lưu DB, service tính khi đọc (A.3) rồi truyền vào.
 * similarProducts do Backend tự ghi sau khi kiểm tra nên trả thẳng chuỗi JSON đã lưu (giống ComplianceCheckResponse).
 */
public record ProductAnalysisResponse(
        Long productId,
        BigDecimal competitivenessScore,
        @JsonRawValue String similarProducts,
        BigDecimal overallScore,
        long rank,
        LocalDateTime analyzedAt
) {
    public static ProductAnalysisResponse from(ProductAnalysis analysis, long rank) {
        return new ProductAnalysisResponse(analysis.getProduct().getId(), analysis.getCompetitivenessScore(),
                analysis.getSimilarProducts(), analysis.getOverallScore(), rank, analysis.getAnalyzedAt());
    }
}
