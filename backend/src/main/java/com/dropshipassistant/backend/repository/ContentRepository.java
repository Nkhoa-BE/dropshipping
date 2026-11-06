package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Content;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ContentRepository extends JpaRepository<Content, Long> {

    List<Content> findByProductIdOrderByCreatedAtDesc(Long productId);

    /** API #20: mới nhất trước; trùng createdAt thì id lớn hơn đứng trước (Contract A.11). */
    List<Content> findByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    Optional<Content> findByIdAndProductUserId(Long id, Long userId);

    boolean existsByProductId(Long productId);

    /**
     * #4: trạng thái nội dung MỚI NHẤT của từng sản phẩm thuộc tài khoản, một câu truy vấn.
     * "Mới nhất" = không có nội dung nào cùng sản phẩm tạo sau nó (trùng createdAt thì so id),
     * cùng thứ tự với #20. Sản phẩm chưa có nội dung không có dòng.
     */
    @Query("""
            SELECT c.product.id AS productId, c.status AS status
            FROM Content c
            WHERE c.product.user.id = :userId
              AND NOT EXISTS (
                  SELECT 1 FROM Content c2
                  WHERE c2.product = c.product
                    AND (c2.createdAt > c.createdAt OR (c2.createdAt = c.createdAt AND c2.id > c.id)))
            """)
    List<ProductContentStatus> findLatestStatusByUser(@Param("userId") Long userId);

    /** #5: nội dung mới nhất của một sản phẩm. */
    Optional<Content> findFirstByProductIdOrderByCreatedAtDescIdDesc(Long productId);
}
