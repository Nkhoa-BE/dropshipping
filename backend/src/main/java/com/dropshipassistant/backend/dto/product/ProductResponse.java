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
        String imageUrl,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    /** V2.16: đường dẫn #65 của ảnh người bán tự thêm; null = chưa có. Ảnh Kho CJ vẫn lấy từ #49, #50. */
    static String imageUrl(Product product) {
        return product.getImageId() == null ? null : "/api/product-images/" + product.getImageId();
    }

    public static ProductResponse from(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getPrice(),
                product.getCost(),
                product.getDescription(),
                product.getCategory(),
                product.getReferenceId(),
                imageUrl(product),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }
}