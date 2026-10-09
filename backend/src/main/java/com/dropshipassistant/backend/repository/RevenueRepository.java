package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Revenue;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RevenueRepository extends JpaRepository<Revenue, Long> {

    List<Revenue> findByProductIdOrderByDateDesc(Long productId);

    Optional<Revenue> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductId(Long productId);
}