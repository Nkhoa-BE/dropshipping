package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Cost;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CostRepository extends JpaRepository<Cost, Long> {

    List<Cost> findByProductIdOrderByDateDesc(Long productId);

    Optional<Cost> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductId(Long productId);
}