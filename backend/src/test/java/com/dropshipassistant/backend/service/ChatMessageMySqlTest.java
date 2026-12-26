package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.entity.ChatMessage;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.ChatRole;
import com.dropshipassistant.backend.repository.ChatMessageRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Limit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Tích hợp với MySQL thật (Contract V2.15, A.13): bảng chat_messages do Hibernate tạo, các truy vấn của repository,
 * và #7 xóa sản phẩm có tin chat → 204, tin giữ lại với product_id = NULL. Chạy khi có DB_USERNAME, DB_PASSWORD như
 * AiUsageLogMySqlTest; không có thì bỏ qua. Dữ liệu tạo ra được xóa sau khi chạy.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
class ChatMessageMySqlTest {

    @MockitoBean
    private AiServiceClient aiServiceClient;

    @Autowired private ChatMessageRepository chatMessageRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private ProductService productService;
    @Autowired private ChatService chatService;
    @Autowired private JdbcTemplate jdbcTemplate;

    private Long userId;

    @AfterEach
    void cleanUp() {
        if (userId != null) {
            jdbcTemplate.update("DELETE FROM chat_messages WHERE user_id = ?", userId);
            jdbcTemplate.update("DELETE FROM products WHERE user_id = ?", userId);
            userRepository.deleteById(userId);
        }
    }

    @Test
    void deleteProductWithChat_keepsMessagesWithNullProduct_andRepositoryQueriesWork() {
        User user = userRepository.save(User.builder()
                .email("it.chat." + System.nanoTime() + "@example.test").passwordHash("x").build());
        userId = user.getId();
        Product product = productRepository.save(Product.builder().user(user).name("Nhẫn chat IT")
                .price(new BigDecimal("300000")).build());

        for (int i = 1; i <= 8; i++) {
            chatMessageRepository.save(ChatMessage.builder().user(user)
                    .role(i % 2 == 1 ? ChatRole.USER : ChatRole.ASSISTANT)
                    .content("tin " + i).product(i <= 2 ? product : null)
                    .inScope(i % 2 == 1 ? null : true).sources(i % 2 == 1 ? null : "[]")
                    .suggestedProducts(i % 2 == 1 ? null : "[]")
                    .createdAt(LocalDateTime.now()).build());
        }

        assertThat(chatMessageRepository.findTop6ByUserIdOrderByIdDesc(userId))
                .extracting(ChatMessage::getContent).containsExactly("tin 8", "tin 7", "tin 6", "tin 5", "tin 4", "tin 3");
        assertThat(chatService.list(userId, "3")).extracting(r -> r.content()).containsExactly("tin 6", "tin 7", "tin 8");
        assertThat(chatMessageRepository.findByUserIdOrderByIdDesc(userId, Limit.of(100))).hasSize(8);

        productService.delete(userId, product.getId());

        assertThat(productRepository.findById(product.getId())).isEmpty();
        List<Long> productIds = jdbcTemplate.queryForList(
                "SELECT product_id FROM chat_messages WHERE user_id = ? ORDER BY id", Long.class, userId);
        assertThat(productIds).hasSize(8).containsOnlyNulls();

        chatService.clear(userId);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM chat_messages WHERE user_id = ?", Integer.class, userId))
                .isZero();
    }
}
