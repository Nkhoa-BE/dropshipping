package com.dropshipassistant.backend.dto.catalog;

import java.math.BigDecimal;

/**
 * Một dòng trong seed/catalog_products.json (Duy xuất). Tên trường camelCase theo A.12.
 * referenceId khai báo String: Jackson đọc chuỗi nguyên vẹn; nếu file lỡ ghi pid dạng số thì Jackson
 * vẫn chuyển sang chuỗi, và kiểm tra "đuôi 00" của CatalogSeeder sẽ bắt trường hợp đã bị làm tròn từ trước.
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
        BigDecimal competitivenessScore
) {
}
