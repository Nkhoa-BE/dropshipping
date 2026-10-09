package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ProductAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductAnalysisRepository extends JpaRepository<ProductAnalysis, Long> {

    Optional<ProductAnalysis> findByProductId(Long productId);

    List<ProductAnalysis> findByProductUserIdOrderByOverallScoreDesc(Long userId);

    boolean existsByProductId(Long productId);
}