package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ChatMessage;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** Lịch sử chatbot (Contract V2.15, A.13). Các truy vấn theo người dùng dùng chỉ mục (user_id, id). */
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    /** #62: 6 tin gần nhất, MỚI trước; ChatService đảo lại thành cũ trước trước khi gửi làm history. */
    List<ChatMessage> findTop6ByUserIdOrderByIdDesc(Long userId);

    /** #63: N tin mới nhất, MỚI trước; ChatService đảo lại thành cũ trước. */
    List<ChatMessage> findByUserIdOrderByIdDesc(Long userId, Limit limit);

    /** #64: xóa hẳn toàn bộ tin của người dùng. SQL gốc để không phụ thuộc cách JPQL dịch m.user.id trong DELETE. */
    @Modifying
    @Query(value = "DELETE FROM chat_messages WHERE user_id = :userId", nativeQuery = true)
    int deleteByUserId(@Param("userId") Long userId);

    /** #7: tin gắn sản phẩm sắp xóa giữ lại, product_id = NULL (A.3 "Xóa dữ liệu"). */
    @Modifying
    @Query(value = "UPDATE chat_messages SET product_id = NULL WHERE product_id = :productId", nativeQuery = true)
    int clearProduct(@Param("productId") Long productId);
}
