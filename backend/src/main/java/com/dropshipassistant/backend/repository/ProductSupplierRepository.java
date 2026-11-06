package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ProductSupplier;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductSupplierRepository extends JpaRepository<ProductSupplier, Long> {

    @EntityGraph(attributePaths = "supplier")
    List<ProductSupplier> findByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    @EntityGraph(attributePaths = {"supplier", "product"})
    Optional<ProductSupplier> findByIdAndProductUserId(Long id, Long userId);

    List<ProductSupplier> findBySupplierId(Long supplierId);

    boolean existsByProductIdAndSupplierId(Long productId, Long supplierId);

    /** #4: số nguồn hàng của từng sản phẩm thuộc tài khoản, một câu GROUP BY. Sản phẩm không có nguồn không có dòng. */
    @Query("""
            SELECT ps.product.id AS id, COUNT(ps) AS total
            FROM ProductSupplier ps
            WHERE ps.product.user.id = :userId
            GROUP BY ps.product.id
            """)
    List<IdCount> countPerProduct(@Param("userId") Long userId);

    /** #9: số sản phẩm đang gắn từng nhà cung cấp của tài khoản. */
    @Query("""
            SELECT ps.supplier.id AS id, COUNT(ps) AS total
            FROM ProductSupplier ps
            WHERE ps.supplier.user.id = :userId
            GROUP BY ps.supplier.id
            """)
    List<IdCount> countPerSupplier(@Param("userId") Long userId);

    /** #5: số nguồn hàng của một sản phẩm. */
    long countByProductId(Long productId);
}
