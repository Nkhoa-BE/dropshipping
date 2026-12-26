package com.dropshipassistant.backend.dto.dashboard;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DashboardOverviewResponse(
        LocalDate from,
        LocalDate to,
        long productCount,
        BigDecimal totalCost,
        BigDecimal totalRevenue,
        BigDecimal profit,
        BigDecimal profitMargin
) {
}
