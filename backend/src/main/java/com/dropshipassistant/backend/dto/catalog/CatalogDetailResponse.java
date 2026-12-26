package com.dropshipassistant.backend.dto.catalog;

import com.dropshipassistant.backend.entity.CatalogProduct;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Response #50: các trường như một phần tử #49, thêm description, usdVndRate, rateDate (A.12).
 * Record phẳng (không lồng CatalogItemResponse) để JSON đúng dạng Contract, không có object con "item".
 * V2.11 dòng 4: thêm nameVi, descriptionVi như #49.
 */
public record CatalogDetailResponse(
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
        Long adoptedProductId,
        String description,
        BigDecimal usdVndRate,
        LocalDate rateDate
) {
    public static CatalogDetailResponse from(CatalogProduct c, BigDecimal suggestedPrice, BigDecimal sourceCost,
                                             long catalogRank, Long adoptedProductId,
                                             BigDecimal usdVndRate, LocalDate rateDate) {
        return new CatalogDetailResponse(c.getId(), c.getReferenceId(), c.getName(), c.getNameVi(),
                c.getDescriptionVi(), c.getCategory(), c.getImageUrl(),
                suggestedPrice, sourceCost, c.getListedNum(), c.getOverallScore(), c.getCompetitivenessScore(),
                catalogRank, adoptedProductId, c.getDescription(), usdVndRate, rateDate);
    }
}
