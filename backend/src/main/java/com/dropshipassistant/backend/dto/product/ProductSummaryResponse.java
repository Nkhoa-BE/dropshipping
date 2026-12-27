package com.dropshipassistant.backend.dto.product;

import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.enums.ContentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Response #4 (từng phần tử) và #5 (Contract A.4, V2.4 dòng 14): các trường của ProductResponse
 * cộng 5 trường tóm tắt cho thẻ sản phẩm và đầu trang chi tiết, và readyContentId (V2.4 dòng 16).
 * Tách record riêng thay vì thêm vào ProductResponse: #3, #6, #16 không tính các trường này,
 * nên không phải trả giá trị giả (0, null) có thể bị hiểu nhầm là "chưa có".
 */
public record ProductSummaryResponse(
        Long id,
        String name,
        BigDecimal price,
        BigDecimal cost,
        String description,
        String category,
        String referenceId,
        String imageUrl,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        BigDecimal overallScore,
        Long rank,
        Long analyzedCount,
        long sourceCount,
        ContentStatus latestContentStatus,
        Long readyContentId
) {
    /**
     * overallScore, rank, analyzedCount null = chưa phân tích (analyzedCount là mẫu số của "Hạng x/y");
     * latestContentStatus null = chưa có nội dung.
     * readyContentId: id bản SẴN SÀNG mới nhất (theo updatedAt); null = chưa có bản nào sẵn sàng.
     * Tách khỏi latestContentStatus vì tạo bản nháp mới không làm sản phẩm mất bản đã sẵn sàng.
     * referenceId (V2.5) đọc thẳng từ product nên chữ ký from() không đổi.
     */
    public static ProductSummaryResponse from(Product product, BigDecimal overallScore, Long rank, Long analyzedCount,
                                              long sourceCount, ContentStatus latestContentStatus,
                                              Long readyContentId) {
        return new ProductSummaryResponse(product.getId(), product.getName(), product.getPrice(), product.getCost(),
                product.getDescription(), product.getCategory(), product.getReferenceId(), ProductResponse.imageUrl(product),
                product.getCreatedAt(), product.getUpdatedAt(),
                overallScore, rank, analyzedCount, sourceCount, latestContentStatus, readyContentId);
    }
}
