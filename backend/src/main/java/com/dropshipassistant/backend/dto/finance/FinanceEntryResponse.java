package com.dropshipassistant.backend.dto.finance;

import com.dropshipassistant.backend.entity.Cost;
import com.dropshipassistant.backend.entity.Revenue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record FinanceEntryResponse(
        Long id,
        Long productId,
        BigDecimal amount,
        String description,
        LocalDate date,
        LocalDateTime createdAt
) {
    public static FinanceEntryResponse from(Cost cost) {
        return new FinanceEntryResponse(cost.getId(), cost.getProduct().getId(), cost.getAmount(),
                cost.getDescription(), cost.getDate(), cost.getCreatedAt());
    }

    public static FinanceEntryResponse from(Revenue revenue) {
        return new FinanceEntryResponse(revenue.getId(), revenue.getProduct().getId(), revenue.getAmount(),
                revenue.getDescription(), revenue.getDate(), revenue.getCreatedAt());
    }
}
