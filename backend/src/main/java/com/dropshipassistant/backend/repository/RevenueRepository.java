package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Revenue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface RevenueRepository extends JpaRepository<Revenue, Long> {

    List<Revenue> findByProductIdOrderByDateDescIdDesc(Long productId);

    Optional<Revenue> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductId(Long productId);

    @Query("select coalesce(sum(e.amount), 0) from Revenue e where e.product.id = :productId")
    BigDecimal sumAmountByProductId(@Param("productId") Long productId);
}
