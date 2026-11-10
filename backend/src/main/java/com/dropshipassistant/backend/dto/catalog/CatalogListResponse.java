package com.dropshipassistant.backend.dto.catalog;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Response #49. catalogSize = tổng số sản phẩm kho (không phải số dòng sau lọc), để giao diện ghi "Hạng x/49".
 * Bọc object thay vì trả mảng trần để kèm tỷ giá và ngày tỷ giá cho dòng ghi chú (A.12).
 */
public record CatalogListResponse(
        long catalogSize,
        BigDecimal usdVndRate,
        LocalDate rateDate,
        List<CatalogItemResponse> items
) {
}
