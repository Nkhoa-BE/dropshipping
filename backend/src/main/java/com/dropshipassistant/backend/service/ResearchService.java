package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.research.ProductAnalysisResponse;
import com.dropshipassistant.backend.dto.research.SimilarProduct;
import com.dropshipassistant.backend.dto.research.ai.AiResearchRequest;
import com.dropshipassistant.backend.dto.research.ai.AiResearchResponse;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ProductAnalysisRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * API #17 (phân tích) và #18 (xem kết quả) — Contract C.1, A.3 (rank).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ResearchService {

    static final int MAX_SIMILAR_PRODUCTS = 10;
    private static final BigDecimal MAX_SCORE = BigDecimal.valueOf(100);

    private final ProductRepository productRepository;
    private final ProductSupplierRepository productSupplierRepository;
    private final ProductAnalysisRepository productAnalysisRepository;
    private final AiGateway aiGateway;
    private final JsonMapper jsonMapper;

    /**
     * #17. Không đặt @Transactional: gọi AI (tới 15 giây) nằm ngoài transaction; chỉ câu UPSERT/DELETE
     * mở transaction riêng (khai báo trên repository). AI lỗi → exception trước khi lưu, kết quả cũ giữ nguyên;
     * riêng 422 PRODUCT_PROHIBITED thì xóa kết quả cũ rồi mới ném lỗi (V2.5 dòng 12).
     * Luôn trả 200 vì là UPSERT (controller).
     */
    public ProductAnalysisResponse analyze(Long userId, Long productId) {
        Product product = getOwnedProduct(userId, productId);

        List<AiResearchRequest.Source> sources = productSupplierRepository
                .findByProductIdOrderByCreatedAtDescIdDesc(productId).stream()
                .map(ps -> new AiResearchRequest.Source(ps.getSupplier().getId(), ps.getSourcePrice()))
                .toList();
        AiResearchRequest request = new AiResearchRequest(product.getId(), product.getName(), product.getCategory(),
                product.getPrice(), product.getCost(), product.getDescription(), sources, product.getReferenceId());

        AiResearchResponse ai;
        try {
            ai = aiGateway.call(userId, AiEndpoint.RESEARCH_SCORE, request,
                    AiResearchResponse.class, r -> validateResponse(productId, r));
        } catch (AiServiceException ex) {
            // V2.5 dòng 12: sản phẩm thuộc nhóm cấm → xóa kết quả cũ (transaction riêng, sau khi lời gọi AI đã xong
            // và AiGateway đã ghi ai_usage_logs với error_code=PRODUCT_PROHIBITED), để sản phẩm không còn điểm
            // và không còn nằm trong bảng xếp hạng. Các lỗi AI khác giữ nguyên kết quả cũ như trước.
            if (ex.getErrorCode() == ErrorCode.PRODUCT_PROHIBITED) {
                int removed = productAnalysisRepository.deleteByProductId(productId);
                log.info("Sản phẩm {} thuộc nhóm cấm, đã xóa {} kết quả phân tích cũ", productId, removed);
            }
            throw ex;
        }

        productAnalysisRepository.upsert(productId,
                toColumnScale(ai.competitivenessScore()),
                jsonMapper.writeValueAsString(ai.similarProducts()),
                toColumnScale(ai.overallScore()),
                LocalDateTime.now());

        ProductAnalysis saved = productAnalysisRepository.findByProductId(productId)
                .orElseThrow(() -> new IllegalStateException("Không đọc lại được kết quả vừa lưu, productId=" + productId));
        return toResponse(userId, saved);
    }

    /** #18. Chưa phân tích → 404. */
    @Transactional(readOnly = true)
    public ProductAnalysisResponse getAnalysis(Long userId, Long productId) {
        getOwnedProduct(userId, productId);
        ProductAnalysis analysis = productAnalysisRepository.findByProductId(productId)
                .orElseThrow(() -> BusinessException.notFound("Sản phẩm chưa được phân tích"));
        return toResponse(userId, analysis);
    }

    private ProductAnalysisResponse toResponse(Long userId, ProductAnalysis analysis) {
        long rank = 1 + productAnalysisRepository
                .countByProductUserIdAndOverallScoreGreaterThan(userId, analysis.getOverallScore());
        return ProductAnalysisResponse.from(analysis, rank);
    }

    /**
     * Làm tròn HALF_UP 2 chữ số cho khớp cột decimal(5,2). Sai số số thực của Python
     * (46.199999999999996) không phải lỗi hợp đồng nên không chặn (Contract C.1).
     */
    static BigDecimal toColumnScale(BigDecimal score) {
        return score.setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * Kiểm tra phản hồi đúng Contract C.1 trên GIÁ TRỊ GỐC (trước khi làm tròn).
     * Sai → 502, log AI_INVALID_RESPONSE, không lưu.
     */
    static void validateResponse(Long productId, AiResearchResponse r) {
        if (!Objects.equals(r.productId(), productId)) {
            throw invalid("productId không khớp: gửi " + productId + ", nhận " + r.productId());
        }
        checkScore("competitivenessScore", r.competitivenessScore());
        checkScore("overallScore", r.overallScore());

        List<SimilarProduct> similar = r.similarProducts();
        if (similar == null) {
            throw invalid("similarProducts null");
        }
        if (similar.size() > MAX_SIMILAR_PRODUCTS) {
            throw invalid("similarProducts có " + similar.size() + " phần tử, tối đa " + MAX_SIMILAR_PRODUCTS);
        }
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < similar.size(); i++) {
            SimilarProduct p = similar.get(i);
            if (p == null || isBlank(p.referenceId()) || isBlank(p.name())) {
                throw invalid("similarProducts[" + i + "] thiếu referenceId hoặc name");
            }
            if (p.similarityScore() == null || p.similarityScore() < 0 || p.similarityScore() > 1) {
                throw invalid("similarProducts[" + i + "].similarityScore ngoài 0–1: " + p.similarityScore());
            }
            if (!seen.add(p.referenceId())) {
                throw invalid("similarProducts[" + i + "].referenceId trùng: " + p.referenceId());
            }
        }
    }

    private static void checkScore(String field, BigDecimal score) {
        if (score == null || score.signum() < 0 || score.compareTo(MAX_SCORE) > 0) {
            throw invalid(field + " thiếu hoặc ngoài 0–100: " + score);
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static AiServiceException invalid(String reason) {
        log.warn("Phản hồi /research/score sai hợp đồng: {}", reason);
        return AiServiceException.invalidResponse(new IllegalStateException(reason));
    }

    private Product getOwnedProduct(Long userId, Long productId) {
        // Không thuộc người dùng cũng trả 404 như không tồn tại (chặn IDOR)
        return productRepository.findByIdAndUserId(productId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy sản phẩm"));
    }
}
