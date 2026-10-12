package com.dropshipassistant.backend.dto.finance;

import java.math.BigDecimal;

public record EffectivenessResponse(
        Long productId,
        BigDecimal totalCost,
        BigDecimal totalRevenue,
        BigDecimal profit
) {
}
