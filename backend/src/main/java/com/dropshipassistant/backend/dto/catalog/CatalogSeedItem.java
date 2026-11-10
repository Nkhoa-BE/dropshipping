package com.dropshipassistant.backend.dto.catalog;

import java.math.BigDecimal;

/**
 * Một dòng trong seed/catalog_products.json (Duy xuất). Tên trường camelCase theo A.12.
 * referenceId khai báo String: Jackson đọc chuỗi nguyên vẹn. imageUrl tùy chọn (V2.5 dòng 11).
 */
public record CatalogSeedItem(
        String referenceId,
        String name,
        String description,
        String category,
        BigDecimal sourceCostUsd,
        BigDecimal suggestedPriceUsd,
        Integer listedNum,
        BigDecimal overallScore,
        BigDecimal competitivenessScore,
        String imageUrl
) {
}
