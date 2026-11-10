package com.dropshipassistant.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Sản phẩm trong kho tham khảo (Contract V2.5 A.12, bảng thứ 13): 49 sản phẩm CJ thật có điểm AI tính sẵn.
 * - Dữ liệu hệ thống, dùng chung cho mọi người dùng: không có khóa ngoại tới users (giống compliance_rules).
 * - @Immutable: Hibernate không bao giờ sinh câu UPDATE cho bảng này; chỉ CatalogSeeder chèn khi bảng trống.
 *   Không có @Setter vì không có API sửa kho; tạo đối tượng bằng builder.
 * - Giá lưu bằng USD như dữ liệu gốc CJ; quy đổi VND lúc đọc theo tỷ giá cấu hình (A.12), để đổi tỷ giá
 *   không phải nạp lại dữ liệu.
 */
@Entity
@Immutable
@Table(name = "catalog_products")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class CatalogProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** pid CJ dạng chuỗi (19 chữ số). Lưu chuỗi vì 19 chữ số vượt giới hạn số nguyên an toàn của JavaScript. */
    @Column(name = "reference_id", nullable = false, unique = true, length = 30)
    private String referenceId;

    /** Tên gốc tiếng Anh từ CJ (F.9). */
    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    /** Một trong 5 tên tiếng Việt (F.8); seeder kiểm tra. */
    @Column(name = "category", nullable = false, length = 100)
    private String category;

    @Column(name = "source_cost_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal sourceCostUsd;

    /** Giá bán gợi ý của CJ (F.10: thường cao bất thường, người dùng xác nhận lại khi chọn bán). */
    @Column(name = "suggested_price_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal suggestedPriceUsd;

    @Column(name = "listed_num", nullable = false)
    private Integer listedNum;

    /** Điểm tính sẵn bằng đúng công thức C.1, đã loại chính sản phẩm khỏi tập so sánh. */
    @Column(name = "overall_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal overallScore;

    @Column(name = "competitiveness_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal competitivenessScore;

    /** V2.5 dòng 11: ảnh chính của sản phẩm trên CJ (https). Null = giao diện dùng ảnh minh họa theo danh mục. */
    @Column(name = "image_url", length = 1000)
    private String imageUrl;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
