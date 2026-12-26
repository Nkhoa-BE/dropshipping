package com.dropshipassistant.backend.dto.productsource;

import com.dropshipassistant.backend.entity.ProductSupplier;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Response #12–#14 (Contract A.6). V2.6: supplier thêm {@code active} để giao diện đánh dấu nguồn hàng tới
 * nhà cung cấp đã ngừng sử dụng (liên kết cũ vẫn giữ, vẫn sửa giá/gỡ/áp giá vốn được).
 */
public record ProductSupplierResponse(
        Long id,
        Long productId,
        SupplierInfo supplier,
        BigDecimal sourcePrice,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public record SupplierInfo(Long id, String name, Boolean active) {
    }

    public static ProductSupplierResponse from(ProductSupplier ps) {
        return new ProductSupplierResponse(
                ps.getId(),
                ps.getProduct().getId(),
                new SupplierInfo(ps.getSupplier().getId(), ps.getSupplier().getName(), ps.getSupplier().getActive()),
                ps.getSourcePrice(),
                ps.getCreatedAt(),
                ps.getUpdatedAt()
        );
    }
}
