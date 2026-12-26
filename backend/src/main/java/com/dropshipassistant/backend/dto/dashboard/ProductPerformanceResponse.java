package com.dropshipassistant.backend.dto.dashboard;

import java.math.BigDecimal;

public record ProductPerformanceResponse(
        Long productId,
        String name,
        BigDecimal totalCost,
        BigDecimal totalRevenue,
        BigDecimal profit,
        BigDecimal profitMargin
) {
}
