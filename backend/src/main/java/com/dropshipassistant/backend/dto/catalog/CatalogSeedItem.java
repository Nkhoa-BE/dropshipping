package com.dropshipassistant.backend.dto.catalog;

import java.math.BigDecimal;

/**
 * Một dòng trong seed/catalog_products.json (Duy xuất). Tên trường camelCase theo A.12.
 * referenceId khai báo String: Jackson đọc chuỗi nguyên vẹn. imageUrl tùy chọn (V2.5 dòng 11).
 * nameVi, descriptionVi tùy chọn (V2.11 dòng 4): thiếu khóa và null đều đọc thành null, cả hai hợp lệ.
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
        String imageUrl,
        String nameVi,
        String descriptionVi
) {
    /** Dòng seed chưa có tên, mô tả tiếng Việt (file seed trước V2.11). */
    public CatalogSeedItem(String referenceId, String name, String description, String category,
                           BigDecimal sourceCostUsd, BigDecimal suggestedPriceUsd, Integer listedNum,
                           BigDecimal overallScore, BigDecimal competitivenessScore, String imageUrl) {
        this(referenceId, name, description, category, sourceCostUsd, suggestedPriceUsd, listedNum, overallScore,
                competitivenessScore, imageUrl, null, null);
    }
}
