package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    List<Product> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    Optional<Product> findByIdAndUserId(Long id, Long userId);
}
