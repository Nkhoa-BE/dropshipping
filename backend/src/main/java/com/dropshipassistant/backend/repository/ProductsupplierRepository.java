package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ProductSupplier;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductsupplierRepository extends JpaRepository<ProductSupplier, Long> {
    List<ProductSupplier> findByProductId(Long productId);

    List<ProductSupplier> findBySupplierId(Long supplierId);

    Optional<ProductSupplier> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductIdAndSupplierId(Long productId, Long supplierId);
}
