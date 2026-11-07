package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ProductAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ProductAnalysisRepository extends JpaRepository<ProductAnalysis, Long> {

    Optional<ProductAnalysis> findByProductId(Long productId);

    List<ProductAnalysis> findByProductUserIdOrderByOverallScoreDesc(Long userId);

    boolean existsByProductId(Long productId);

    /**
     * Lưu kết quả mới nhất bằng MỘT câu SQL nguyên tử (Contract C.1, V2.4 dòng 9).
     * Chưa có dòng của product_id → INSERT; đã có (khóa duy nhất uk_product_analyses_product) → UPDATE.
     * Hai lượt phân tích cùng lúc không gây lỗi trùng khóa; lượt ghi sau thắng.
     * Dùng bí danh hàng "AS new" (MySQL ≥ 8.0.19) thay cho VALUES(col) đã bị đánh dấu lỗi thời từ 8.0.20.
     * @Transactional đặt ở đây để transaction chỉ bao đúng câu lệnh này, không bao lời gọi AI phía service.
     */
    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO product_analyses
                (product_id, competitiveness_score, similar_products, overall_score, analyzed_at)
            VALUES (:productId, :competitivenessScore, :similarProducts, :overallScore, :analyzedAt) AS new
            ON DUPLICATE KEY UPDATE
                competitiveness_score = new.competitiveness_score,
                similar_products      = new.similar_products,
                overall_score         = new.overall_score,
                analyzed_at           = new.analyzed_at
            """, nativeQuery = true)
    int upsert(@Param("productId") Long productId,
               @Param("competitivenessScore") BigDecimal competitivenessScore,
               @Param("similarProducts") String similarProducts,
               @Param("overallScore") BigDecimal overallScore,
               @Param("analyzedAt") LocalDateTime analyzedAt);

    /** rank = 1 + số sản phẩm đã phân tích của cùng tài khoản có overallScore lớn hơn (A.3). */
    long countByProductUserIdAndOverallScoreGreaterThan(Long userId, BigDecimal overallScore);

    /** #5: số sản phẩm đã phân tích của tài khoản (mẫu số của "Hạng x/y"). */
    long countByProductUserId(Long userId);
}