package com.dropshipassistant.backend.dto.research.ai;

import java.math.BigDecimal;
import java.util.List;

/**
 * Request gửi AI Service: POST /research/score (Contract C.1).
 * cost, category, description có thể null; sources lấy từ Product Source, chưa có thì [].
 * Tiền dùng BigDecimal để gửi đúng giá trị đã lưu (không sai số số thực phía Java).
 */
public record AiResearchRequest(
        Long productId,
        String name,
        String category,
        BigDecimal price,
        BigDecimal cost,
        String description,
        List<Source> sources
) {
    public record Source(Long supplierId, BigDecimal sourcePrice) {
    }
}
