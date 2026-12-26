package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.config.EnumCheckConstraintSync.EnumColumn;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.ChatRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Lỗi thật V2.13: bảng ai_usage_logs tạo trước V2.13 có CHECK chỉ gồm 3 chức năng, MySQL từ chối INSERT
 * COMPLIANCE_SUGGEST, #61 trả 200 nhưng không có log và #43 đếm 0. Mệnh đề CHECK dưới đây theo đúng dạng
 * information_schema.CHECK_CONSTRAINTS của MySQL 8 trả về cho CHECK do Hibernate tạo.
 */
class EnumCheckConstraintSyncTest {

    private static final EnumColumn FEATURE = EnumColumn.of("ai_usage_logs", "feature", AiFeature.class);
    private static final String STALE = "(`feature` in (_utf8mb4\\'PRODUCT_RESEARCH\\',_utf8mb4\\'CONTENT_GENERATION\\',_utf8mb4\\'COMPLIANCE_CHECK\\'))";
    /** CHECK tạo ở V2.13 (4 chức năng): V2.15 thêm CHATBOT nên cũng phải tạo lại. */
    private static final String V213 = "(`feature` in (_utf8mb4\\'PRODUCT_RESEARCH\\',_utf8mb4\\'CONTENT_GENERATION\\',_utf8mb4\\'COMPLIANCE_CHECK\\',_utf8mb4\\'COMPLIANCE_SUGGEST\\'))";
    private static final String CURRENT = "(`feature` in (_utf8mb4\\'PRODUCT_RESEARCH\\',_utf8mb4\\'CONTENT_GENERATION\\',_utf8mb4\\'COMPLIANCE_CHECK\\',_utf8mb4\\'COMPLIANCE_SUGGEST\\',_utf8mb4\\'CHATBOT\\'))";
    private static final String ALL_FEATURES = "('PRODUCT_RESEARCH', 'CONTENT_GENERATION', 'COMPLIANCE_CHECK', 'COMPLIANCE_SUGGEST', 'CHATBOT')";

    private JdbcTemplate jdbc;
    private EnumCheckConstraintSync sync;

    @BeforeEach
    void setUp() {
        jdbc = mock(JdbcTemplate.class);
        sync = new EnumCheckConstraintSync(jdbc);
    }

    private void checks(Map<String, Object>... rows) {
        when(jdbc.queryForList(EnumCheckConstraintSync.FIND_CHECKS, "ai_usage_logs")).thenReturn(List.of(rows));
    }

    @Test
    void columnsCoverAiFeature_withAllFiveValues() {
        assertThat(EnumCheckConstraintSync.COLUMNS).contains(FEATURE);
        assertThat(FEATURE.values()).containsExactly("PRODUCT_RESEARCH", "CONTENT_GENERATION", "COMPLIANCE_CHECK",
                "COMPLIANCE_SUGGEST", "CHATBOT");
    }

    @Test
    void columnsCoverChatRole_v215() {
        assertThat(EnumCheckConstraintSync.COLUMNS)
                .contains(EnumColumn.of("chat_messages", "role", ChatRole.class));
        assertThat(EnumColumn.of("chat_messages", "role", ChatRole.class).values()).containsExactly("USER", "ASSISTANT");
    }

    @Test
    void v213CheckWithoutChatbot_isDroppedAndRecreatedWithAllValues() {
        checks(Map.of("name", "ai_usage_logs_chk_1", "clause", V213));

        sync.sync(FEATURE);

        var order = inOrder(jdbc);
        order.verify(jdbc).execute("ALTER TABLE `ai_usage_logs` DROP CHECK `ai_usage_logs_chk_1`");
        order.verify(jdbc).execute("ALTER TABLE `ai_usage_logs` ADD CONSTRAINT `ai_usage_logs_chk_1` CHECK (`feature` IN "
                + ALL_FEATURES + ")");
    }

    @Test
    void staleCheckWithoutComplianceSuggest_isDroppedAndRecreatedWithAllValues() {
        checks(Map.of("name", "ai_usage_logs_chk_1", "clause", STALE));

        sync.sync(FEATURE);

        var order = inOrder(jdbc);
        order.verify(jdbc).execute("ALTER TABLE `ai_usage_logs` DROP CHECK `ai_usage_logs_chk_1`");
        order.verify(jdbc).execute("ALTER TABLE `ai_usage_logs` ADD CONSTRAINT `ai_usage_logs_chk_1` CHECK (`feature` IN "
                + ALL_FEATURES + ")");
    }

    @Test
    void checkAlreadyHasAllValues_doesNothing() {
        checks(Map.of("name", "ai_usage_logs_chk_1", "clause", CURRENT));

        sync.sync(FEATURE);

        verify(jdbc, never()).execute(anyString());
    }

    @Test
    void checkOnAnotherColumn_isLeftAlone() {
        checks(Map.of("name", "ai_usage_logs_chk_9", "clause", "(`duration_ms` >= 0)"));

        sync.sync(FEATURE);

        verify(jdbc, never()).execute(anyString());
    }

    @Test
    void valueOnlyAsPrefixOfLongerName_countsAsMissing() {
        // COMPLIANCE_CHECK có mặt chỉ vì nằm trong COMPLIANCE_CHECK_X: vẫn phải coi là thiếu.
        checks(Map.of("name", "c1", "clause", "(`feature` in ('PRODUCT_RESEARCH','CONTENT_GENERATION','COMPLIANCE_CHECK_X','COMPLIANCE_SUGGEST','CHATBOT'))"));

        sync.sync(FEATURE);

        verify(jdbc).execute("ALTER TABLE `ai_usage_logs` DROP CHECK `c1`");
    }

    @Test
    void noCheckAtAll_doesNothing() {
        checks();

        sync.sync(FEATURE);

        verify(jdbc, never()).execute(anyString());
    }

    @Test
    void databaseError_doesNotBlockStartup() {
        when(jdbc.queryForList(eq(EnumCheckConstraintSync.FIND_CHECKS), eq("ai_usage_logs")))
                .thenThrow(new DataAccessResourceFailureException("không có information_schema.CHECK_CONSTRAINTS"));

        assertThatCode(() -> sync.afterSingletonsInstantiated()).doesNotThrowAnyException();
        verify(jdbc, never()).execute(anyString());
    }
}
