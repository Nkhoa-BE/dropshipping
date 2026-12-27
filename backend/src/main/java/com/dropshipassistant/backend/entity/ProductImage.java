package com.dropshipassistant.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/**
 * Ảnh người bán tự thêm cho sản phẩm (Contract V2.16, A.4). Tách khỏi products để #4 không phải đọc dữ liệu ảnh.
 * id là UUID ngẫu nhiên, đổi mỗi lần thay ảnh: trình duyệt lưu đệm được lâu mà không hiện nhầm ảnh cũ, và không đoán
 * được đường dẫn (#65 không cần đăng nhập vì thẻ img không gửi được token). Xóa sản phẩm thì ảnh bị xóa theo.
 */
@Entity
@Table(name = "product_images")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductImage {

    @Id
    @Column(name = "id", length = 36)
    private String id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false, unique = true)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Product product;

    @Column(name = "content_type", nullable = false, length = 20)
    private String contentType;

    @Column(name = "data", nullable = false, columnDefinition = "MEDIUMBLOB")
    private byte[] data;
}
