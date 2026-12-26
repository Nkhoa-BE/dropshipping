package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    List<Product> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    Optional<Product> findByIdAndUserId(Long id, Long userId);

    /** #49 (V2.5): một câu cho cả danh sách kho; chỉ sản phẩm của người đang đăng nhập (không lộ của người khác). */
    @Query("""
            SELECT p.referenceId AS referenceId, p.id AS productId
            FROM Product p
            WHERE p.user.id = :userId AND p.referenceId IS NOT NULL
            """)
    List<ProductReference> findReferencesByUserId(@Param("userId") Long userId);

    /** #50: adoptedProductId của một sản phẩm kho. */
    Optional<Product> findByUserIdAndReferenceId(Long userId, String referenceId);

    /** #51: kiểm tra trước khi chọn (lớp chặn thứ hai là UNIQUE(user_id, reference_id)). */
    boolean existsByUserIdAndReferenceId(Long userId, String referenceId);
}
