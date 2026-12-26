package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.product.ProductSummaryResponse;
import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.dropshipassistant.backend.entity.enums.ContentStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductAnalysisRepository;
import com.dropshipassistant.backend.repository.ProductContentStatus;
import com.dropshipassistant.backend.repository.ProductReadyContent;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * API #4 (danh sách) và #5 (chi tiết) kèm các trường tóm tắt (Contract A.4, V2.4 dòng 14 và 16).
 * Tách khỏi ProductService (CRUD) vì chỉ đọc và phụ thuộc 4 repository của các module khác.
 */
@Service
@RequiredArgsConstructor
public class ProductSummaryService {

    private final ProductRepository productRepository;
    private final ProductAnalysisRepository productAnalysisRepository;
    private final ProductSupplierRepository productSupplierRepository;
    private final ContentRepository contentRepository;

    /**
     * #4: đúng 5 truy vấn cho cả danh sách, bất kể bao nhiêu sản phẩm (sản phẩm, kết quả phân tích,
     * số nguồn, trạng thái nội dung mới nhất, bản sẵn sàng mới nhất), không gọi từng sản phẩm (tránh N+1).
     */
    @Transactional(readOnly = true)
    public List<ProductSummaryResponse> findAll(Long userId) {
        List<Product> products = productRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId);

        List<ProductAnalysis> analyses = productAnalysisRepository.findByProductUserIdOrderByOverallScoreDesc(userId);
        Map<Long, BigDecimal> scores = new HashMap<>();
        Map<Long, Long> ranks = ranksOf(analyses, scores);
        Long analyzedCount = (long) analyses.size();

        Map<Long, Long> sourceCounts = new HashMap<>();
        for (IdCount row : productSupplierRepository.countPerProduct(userId)) {
            sourceCounts.put(row.getId(), row.getTotal());
        }
        Map<Long, ContentStatus> latestStatus = new HashMap<>();
        for (ProductContentStatus row : contentRepository.findLatestStatusByUser(userId)) {
            latestStatus.put(row.getProductId(), row.getStatus());
        }
        Map<Long, Long> readyIds = new HashMap<>();
        for (ProductReadyContent row : contentRepository.findLatestByUserAndStatus(userId, ContentStatus.READY)) {
            readyIds.put(row.getProductId(), row.getContentId());
        }

        return products.stream().map(p -> {
            boolean analyzed = scores.containsKey(p.getId());
            return ProductSummaryResponse.from(p, scores.get(p.getId()), ranks.get(p.getId()),
                    analyzed ? analyzedCount : null,
                    sourceCounts.getOrDefault(p.getId(), 0L), latestStatus.get(p.getId()), readyIds.get(p.getId()));
        }).toList();
    }

    /** #5: các trường tóm tắt của một sản phẩm; rank tính bằng cùng định nghĩa với #18 (A.3). */
    @Transactional(readOnly = true)
    public ProductSummaryResponse findById(Long userId, Long productId) {
        Product product = productRepository.findByIdAndUserId(productId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy sản phẩm"));

        BigDecimal score = null;
        Long rank = null;
        Long analyzedCount = null;
        ProductAnalysis analysis = productAnalysisRepository.findByProductId(productId).orElse(null);
        if (analysis != null) {
            score = analysis.getOverallScore();
            rank = 1 + productAnalysisRepository.countByProductUserIdAndOverallScoreGreaterThan(userId, score);
            analyzedCount = productAnalysisRepository.countByProductUserId(userId);
        }
        ContentStatus status = contentRepository.findFirstByProductIdOrderByCreatedAtDescIdDesc(productId)
                .map(Content::getStatus).orElse(null);
        Long readyContentId = contentRepository
                .findFirstByProductIdAndStatusOrderByUpdatedAtDescIdDesc(productId, ContentStatus.READY)
                .map(Content::getId).orElse(null);

        return ProductSummaryResponse.from(product, score, rank, analyzedCount,
                productSupplierRepository.countByProductId(productId), status, readyContentId);
    }

    /**
     * rank = 1 + số sản phẩm có điểm LỚN HƠN (A.3); bằng điểm thì cùng hạng (1, 1, 3).
     * analyses đã sắp điểm giảm dần nên duyệt một lượt: điểm khác điểm trước thì hạng = vị trí + 1.
     * So sánh bằng compareTo vì BigDecimal.equals phân biệt 78.4 với 78.40.
     */
    static Map<Long, Long> ranksOf(List<ProductAnalysis> sortedDesc, Map<Long, BigDecimal> scoresOut) {
        Map<Long, Long> ranks = new HashMap<>();
        BigDecimal previous = null;
        long currentRank = 0;
        for (int i = 0; i < sortedDesc.size(); i++) {
            ProductAnalysis a = sortedDesc.get(i);
            if (previous == null || a.getOverallScore().compareTo(previous) != 0) {
                currentRank = i + 1L;
                previous = a.getOverallScore();
            }
            Long productId = a.getProduct().getId();
            ranks.put(productId, currentRank);
            scoresOut.put(productId, a.getOverallScore());
        }
        return ranks;
    }
}
