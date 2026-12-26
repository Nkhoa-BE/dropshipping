package com.dropshipassistant.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "product_analyses",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_product_analyses_product",
                columnNames = {"product_id"}
        )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Product product;

    @Column(name = "competitiveness_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal competitivenessScore;

    @Column(name = "similar_products", nullable = false, columnDefinition = "JSON")
    private String similarProducts;

    @Column(name = "overall_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal overallScore;

    @Column(name = "analyzed_at", nullable = false)
    private LocalDateTime analyzedAt;

    /**
     * V2.11 dòng 2: phần chia điểm (mảng 3 phần tử) và câu giải thích của lần chấm mới nhất, lưu nguyên dạng JSON
     * như similarProducts. NULL = lần chấm đó AI Service không trả (tắt giải thích) hoặc chấm trước V2.11.
     */
    @Column(name = "score_breakdown", columnDefinition = "JSON")
    private String scoreBreakdown;

    @Column(name = "explanations", columnDefinition = "JSON")
    private String explanations;
}