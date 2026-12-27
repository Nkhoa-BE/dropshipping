package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductImageRepository extends JpaRepository<ProductImage, String> {

    /** Xóa thẳng, không đọc dữ liệu ảnh lên trước. */
    @Modifying
    @Query("DELETE FROM ProductImage i WHERE i.product.id = :productId")
    int deleteByProductId(@Param("productId") Long productId);
}
