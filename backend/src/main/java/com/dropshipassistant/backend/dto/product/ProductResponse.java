package com.dropshipassistant.backend.dto.product;

import com.dropshipassistant.backend.entity.Product;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Response #3, #6, #16, #51 (Contract A.4). referenceId (V2.5): pid CJ khi tạo từ kho (#51), null khi tự nhập.
 */
public record ProductResponse(
        Long id,
        String name,
        BigDecimal price,
        BigDecimal cost,
        String description,
        String category,
        String referenceId,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static ProductResponse from(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getPrice(),
                product.getCost(),
                product.getDescription(),
                product.getCategory(),
                product.getReferenceId(),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }
}