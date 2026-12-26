package com.dropshipassistant.backend.dto.dashboard;

import java.math.BigDecimal;

public record DashboardAlertResponse(
        Long productId,
        String productName,
        AlertType type,
        String message,
        BigDecimal totalCost,
        BigDecimal totalRevenue,
        BigDecimal profit,
        BigDecimal profitMargin
) {
}
