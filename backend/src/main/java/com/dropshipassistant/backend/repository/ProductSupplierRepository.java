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

    /**
     * #9 (V2.6): số sản phẩm CỦA NGƯỜI GỌI đang gắn từng nhà cung cấp. Lọc theo chủ sản phẩm (không còn chủ
     * nhà cung cấp). UNIQUE(product_id, supplier_id) nên COUNT liên kết = số sản phẩm.
     */
    @Query("""
            SELECT ps.supplier.id AS id, COUNT(ps) AS total
            FROM ProductSupplier ps
            WHERE ps.product.user.id = :userId
            GROUP BY ps.supplier.id
            """)
    List<IdCount> countPerSupplier(@Param("userId") Long userId);

    /** #52: số sản phẩm của người gọi gắn một nhà cung cấp; > 0 thì được xem cả khi nhà cung cấp đã ngừng. */
    long countBySupplierIdAndProductUserId(Long supplierId, Long userId);

    /** #53: tổng số liên kết nguồn hàng của từng nhà cung cấp (mọi người bán), chỉ là con số. */
    @Query("""
            SELECT ps.supplier.id AS id, COUNT(ps) AS total
            FROM ProductSupplier ps
            GROUP BY ps.supplier.id
            """)
    List<IdCount> countLinksPerSupplier();

    /** #54–#58: tổng số liên kết nguồn hàng của một nhà cung cấp. */
    long countBySupplierId(Long supplierId);

    /** #5: số nguồn hàng của một sản phẩm. */
    long countByProductId(Long productId);
}
