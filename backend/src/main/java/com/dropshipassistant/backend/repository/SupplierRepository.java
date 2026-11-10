package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {

    List<Supplier> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    Optional<Supplier> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndName(Long userId, String name);

    /** #51 (V2.5): dùng lại nhà cung cấp "CJ Dropshipping" của chính người dùng nếu đã có. */
    Optional<Supplier> findByUserIdAndName(Long userId, String name);

    boolean existsByUserIdAndNameAndIdNot(Long userId, String name, Long id);
}
