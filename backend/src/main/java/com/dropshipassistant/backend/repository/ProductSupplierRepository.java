package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ProductSupplier;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductSupplierRepository extends JpaRepository<ProductSupplier, Long> {

    @EntityGraph(attributePaths = "supplier")
    List<ProductSupplier> findByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    @EntityGraph(attributePaths = {"supplier", "product"})
    Optional<ProductSupplier> findByIdAndProductUserId(Long id, Long userId);

    List<ProductSupplier> findBySupplierId(Long supplierId);

    boolean existsByProductIdAndSupplierId(Long productId, Long supplierId);
}
