package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Content;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ContentRepository extends JpaRepository<Content, Long> {

    List<Content> findByProductIdOrderByCreatedAtDesc(Long productId);

    /** API #20: mới nhất trước; trùng createdAt thì id lớn hơn đứng trước (Contract A.11). */
    List<Content> findByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    Optional<Content> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductId(Long productId);
}