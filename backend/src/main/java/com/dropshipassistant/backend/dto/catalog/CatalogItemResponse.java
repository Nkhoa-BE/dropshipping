package com.dropshipassistant.backend.dto.catalog;

import com.dropshipassistant.backend.entity.CatalogProduct;

import java.math.BigDecimal;

/**
 * Một phần tử #49 (Contract A.12). Giá đã quy đổi VND (CatalogPricing); giá USD gốc không trả ra
 * vì giao diện chỉ dùng VND, tỷ giá có ở usdVndRate của response bao ngoài.
 * adoptedProductId: id sản phẩm của chính người đang đăng nhập đã chọn từ món này; null = chưa chọn.
 * nameVi, descriptionVi (V2.11 dòng 4): null nếu chưa có; giao diện ưu tiên bản tiếng Việt.
 */
public record CatalogItemResponse(
        Long id,
        String referenceId,
        String name,
        String nameVi,
        String descriptionVi,
        String category,
        String imageUrl,
        BigDecimal suggestedPrice,
        BigDecimal sourceCost,
        Integer listedNum,
        BigDecimal overallScore,
        BigDecimal competitivenessScore,
        long catalogRank,
        Long adoptedProductId
) {
    public static CatalogItemResponse from(CatalogProduct c, BigDecimal suggestedPrice, BigDecimal sourceCost,
                                           long catalogRank, Long adoptedProductId) {
        return new CatalogItemResponse(c.getId(), c.getReferenceId(), c.getName(), c.getNameVi(),
                c.getDescriptionVi(), c.getCategory(), c.getImageUrl(),
                suggestedPrice, sourceCost, c.getListedNum(), c.getOverallScore(), c.getCompetitivenessScore(),
                catalogRank, adoptedProductId);
    }
}
