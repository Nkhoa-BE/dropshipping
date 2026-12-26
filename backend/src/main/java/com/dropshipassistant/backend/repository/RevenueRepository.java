package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Revenue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RevenueRepository extends JpaRepository<Revenue, Long> {

    List<Revenue> findByProductIdOrderByDateDescIdDesc(Long productId);

    Optional<Revenue> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductId(Long productId);

    @Query("select coalesce(sum(e.amount), 0) from Revenue e where e.product.id = :productId")
    BigDecimal sumAmountByProductId(@Param("productId") Long productId);

    @Query("""
            select e.product.id as productId, sum(e.amount) as total
            from Revenue e
            where e.product.user.id = :userId and e.date between :from and :to
            group by e.product.id
            """)
    List<ProductAmount> sumByProductInRange(@Param("userId") Long userId,
                                            @Param("from") LocalDate from,
                                            @Param("to") LocalDate to);
}
