package com.dropshipassistant.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
/**
 * V2.5 (A.4, A.12): referenceId = pid CJ khi sản phẩm được tạo từ kho (#51); null khi người dùng tự nhập (#3).
 * UNIQUE(user_id, reference_id): mỗi người chỉ chọn một món kho một lần; MySQL cho nhiều NULL trong
 * UNIQUE nên sản phẩm tự nhập không bị ảnh hưởng.
 */
@Table(name = "products", uniqueConstraints = @UniqueConstraint(
        name = "uk_products_user_reference", columnNames = {"user_id", "reference_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "price", nullable = false, precision = 15, scale = 2)
    private BigDecimal price;

    @Column(name = "cost", precision = 15, scale = 2)
    private BigDecimal cost;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "category", length = 100)
    private String category;

    /** pid CJ của sản phẩm kho (V2.5); updatable = false: #6 không đổi được nguồn gốc sản phẩm. */
    @Column(name = "reference_id", length = 30, updatable = false)
    private String referenceId;

    /** V2.16: id ảnh người bán tự thêm (product_images); null = chưa có. Lưu ở đây để #4 không phải đọc bảng ảnh. */
    @Column(name = "image_id", length = 36)
    private String imageId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}