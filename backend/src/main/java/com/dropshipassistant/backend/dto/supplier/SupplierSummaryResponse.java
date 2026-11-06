package com.dropshipassistant.backend.dto.supplier;

import com.dropshipassistant.backend.entity.Supplier;

import java.time.LocalDateTime;

/**
 * Response #9 (từng phần tử, Contract A.5, V2.4 dòng 14): các trường của SupplierResponse cộng productCount.
 * #8, #10 giữ SupplierResponse như cũ.
 */
public record SupplierSummaryResponse(
        Long id,
        String name,
        String phone,
        String email,
        String link,
        String address,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        long productCount
) {
    public static SupplierSummaryResponse from(Supplier supplier, long productCount) {
        return new SupplierSummaryResponse(supplier.getId(), supplier.getName(), supplier.getPhone(),
                supplier.getEmail(), supplier.getLink(), supplier.getAddress(),
                supplier.getCreatedAt(), supplier.getUpdatedAt(), productCount);
    }
}
