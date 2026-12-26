package com.dropshipassistant.backend.entity;

import com.dropshipassistant.backend.entity.enums.ChatRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/**
 * Một tin của chatbot (Contract V2.15, A.13). Mỗi người dùng một luồng hội thoại, sắp theo id.
 * - Chỉ mục (user_id, id): #62 lấy 6 tin gần nhất, #63 lấy N tin mới nhất, #64 xóa theo người dùng.
 * - product: sản phẩm gửi kèm câu hỏi; xóa sản phẩm (#7) thì ProductService đặt product_id = NULL trước khi xóa
 *   (không dùng @OnDelete, để chạy đúng cả với bảng đã có trong CSDL).
 * - sources, suggested_products: mảng JSON dạng chuỗi như ComplianceCheck.warningDetails; tin USER để NULL.
 * - created_at do ChatService gán: tin USER là lúc nhận câu hỏi, tin ASSISTANT là lúc nhận câu trả lời.
 */
@Entity
@Table(
        name = "chat_messages",
        indexes = @Index(name = "idx_chat_messages_user_id", columnList = "user_id, id")
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "role", nullable = false, length = 20)
    private ChatRole role;

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id")
    private Product product;

    /** Chỉ tin ASSISTANT; tin USER để NULL. */
    @Column(name = "in_scope")
    private Boolean inScope;

    /** Mảng JSON chuỗi (tiêu đề đoạn tài liệu); NULL với tin USER. */
    @Column(name = "sources", columnDefinition = "JSON")
    private String sources;

    /** Mảng JSON { referenceId, catalogId, name, overallScore }; NULL với tin USER. */
    @Column(name = "suggested_products", columnDefinition = "JSON")
    private String suggestedProducts;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
