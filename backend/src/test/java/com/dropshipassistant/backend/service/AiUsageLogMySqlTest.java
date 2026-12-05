package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.dto.admin.AdminStatsResponse.AiUsage;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Tích hợp với MySQL thật (cùng CSDL Backend dùng): mỗi Internal API gọi qua AiGateway thật phải ghi được một dòng
 * ai_usage_logs và #43 (AdminStatsService thật) phải đếm được. Bắt đúng lỗi V2.13: CHECK cũ của cột feature từ chối
 * COMPLIANCE_SUGGEST, AiGateway nuốt lỗi ghi log, nên #61 trả 200 mà #43 không tăng. Chỉ client AI là giả.
 * <p>
 * Chạy khi có biến môi trường DB_USERNAME, DB_PASSWORD như lúc chạy Backend; không có thì bỏ qua (như contextLoads
 * cần CSDL). Dữ liệu tạo ra (1 tài khoản, các dòng log của nó) được xóa sau khi chạy.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
class AiUsageLogMySqlTest {

    @MockitoBean
    private AiServiceClient aiServiceClient;

    @Autowired private AiGateway aiGateway;
    @Autowired private AdminStatsService adminStatsService;
    @Autowired private UserRepository userRepository;
    @Autowired private JdbcTemplate jdbcTemplate;

    private Long userId;

    @AfterEach
    void cleanUp() {
        if (userId != null) {
            jdbcTemplate.update("DELETE FROM ai_usage_logs WHERE user_id = ?", userId);
            userRepository.deleteById(userId);
        }
    }

    @Test
    void everyInternalApi_successAndFailure_isLoggedAndCountedBy43() {
        userId = userRepository.save(User.builder()
                .email("it.ai-usage." + System.nanoTime() + "@example.test")
                .passwordHash("x")
                .build()).getId();

        for (AiEndpoint endpoint : AiEndpoint.values()) {
            AiUsage before = usage(endpoint);

            when(aiServiceClient.post(eq(endpoint), any(), eq(String.class))).thenReturn("ok");
            aiGateway.call(userId, endpoint, Map.of(), String.class);

            when(aiServiceClient.post(eq(endpoint), any(), eq(String.class)))
                    .thenThrow(new IllegalStateException("lỗi giả"));
            try {
                aiGateway.call(userId, endpoint, Map.of(), String.class);
            } catch (RuntimeException expected) {
                // AiGateway đổi thành AiServiceException 502; ở đây chỉ kiểm log
            }

            AiUsage after = usage(endpoint);
            assertThat(after.total() - before.total()).as("#43 %s: số lượt gọi", endpoint.feature()).isEqualTo(2);
            assertThat(after.success() - before.success()).as("#43 %s: thành công", endpoint.feature()).isEqualTo(1);
            assertThat(after.failed() - before.failed()).as("#43 %s: thất bại", endpoint.feature()).isEqualTo(1);
        }

        Integer rows = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ai_usage_logs WHERE user_id = ?", Integer.class, userId);
        assertThat(rows).isEqualTo(2 * AiEndpoint.values().length);
    }

    private AiUsage usage(AiEndpoint endpoint) {
        return adminStatsService.stats(null, null).aiUsage().stream()
                .filter(u -> u.feature() == endpoint.feature())
                .findFirst()
                .orElseThrow(() -> new AssertionError("#43 không có chức năng " + endpoint.feature()));
    }
}
