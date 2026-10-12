package com.dropshipassistant.backend.dto.productsource;

import com.dropshipassistant.backend.entity.ProductSupplier;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProductSupplierResponse(
        Long id,
        Long productId,
        SupplierInfo supplier,
        BigDecimal sourcePrice,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public record SupplierInfo(Long id, String name) {
    }

    public static ProductSupplierResponse from(ProductSupplier ps) {
        return new ProductSupplierResponse(
                ps.getId(),
                ps.getProduct().getId(),
                new SupplierInfo(ps.getSupplier().getId(), ps.getSupplier().getName()),
                ps.getSourcePrice(),
                ps.getCreatedAt(),
                ps.getUpdatedAt()
        );
    }
}
