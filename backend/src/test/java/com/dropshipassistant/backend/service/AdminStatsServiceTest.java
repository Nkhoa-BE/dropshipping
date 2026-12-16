package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.admin.AdminStatsResponse;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.AiUsageLogRepository;
import com.dropshipassistant.backend.repository.AiUsageStatRow;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra #43 theo Contract A.9 dòng 12: khoảng ngày độc lập và trọn ngày, from sau to → 400,
 * đủ 3 chức năng theo thứ tự, 0 lượt gọi → null, làm tròn successRate và avgDurationMs.
 */
class AdminStatsServiceTest {

    private UserRepository userRepository;
    private AiUsageLogRepository logRepository;
    private AdminStatsService service;

    /** Dòng GROUP BY giả, thay cho projection Spring Data tạo lúc chạy. */
    record Row(AiFeature feature, Long total, Long success, Double avg) implements AiUsageStatRow {
        public AiFeature getFeature() { return feature; }
        public Long getTotal() { return total; }
        public Long getSuccess() { return success; }
        public Double getAvgDuration() { return avg; }
    }

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        logRepository = mock(AiUsageLogRepository.class);
        service = new AdminStatsService(userRepository, logRepository);
        when(logRepository.summarize(any(), any())).thenReturn(List.of());
    }

    @Test
    void noRange_allTime_nullBoundsAndNullFromTo() {
        AdminStatsResponse result = service.stats(null, null);

        verify(logRepository).summarize(isNull(), isNull());
        verify(userRepository).countCreatedBetween(isNull(), isNull());
        assertThat(result.from()).isNull();
        assertThat(result.to()).isNull();
    }

    @Test
    void fullRange_toIsWholeDay_endExclusiveNextMidnight() {
        service.stats(LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 31));

        verify(logRepository).summarize(LocalDateTime.of(2026, 10, 1, 0, 0), LocalDateTime.of(2026, 11, 1, 0, 0));
        verify(userRepository).countCreatedBetween(LocalDateTime.of(2026, 10, 1, 0, 0), LocalDateTime.of(2026, 11, 1, 0, 0));
    }

    @Test
    void onlyFrom_and_onlyTo_areIndependent() {
        service.stats(LocalDate.of(2026, 11, 1), null);
        verify(logRepository).summarize(eq(LocalDateTime.of(2026, 11, 1, 0, 0)), isNull());

        service.stats(null, LocalDate.of(2026, 10, 31));
        verify(logRepository).summarize(isNull(), eq(LocalDateTime.of(2026, 11, 1, 0, 0)));
    }

    @Test
    void sameDay_isAllowed() {
        LocalDate day = LocalDate.of(2026, 11, 3);

        service.stats(day, day);

        verify(logRepository).summarize(LocalDateTime.of(2026, 11, 3, 0, 0), LocalDateTime.of(2026, 11, 4, 0, 0));
    }

    @Test
    void fromAfterTo_400_withoutQuerying() {
        assertThatThrownBy(() -> service.stats(LocalDate.of(2026, 11, 2), LocalDate.of(2026, 11, 1)))
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(userRepository);
        verify(logRepository, org.mockito.Mockito.never()).summarize(any(), any());
    }

    @Test
    void users_currentCountsAndNewInPeriod() {
        when(userRepository.countByStatusNot(UserStatus.DELETED)).thenReturn(25L);
        when(userRepository.countByStatus(UserStatus.ACTIVE)).thenReturn(24L);
        when(userRepository.countByStatus(UserStatus.LOCKED)).thenReturn(1L);
        when(userRepository.countCreatedBetween(any(), any())).thenReturn(6L);

        assertThat(service.stats(null, null).users()).isEqualTo(new AdminStatsResponse.Users(25, 24, 1, 6));
    }

    @Test
    void aiUsage_alwaysFiveFeaturesInOrder_missingAreZeroWithNulls() {
        when(logRepository.summarize(any(), any())).thenReturn(List.of(
                new Row(AiFeature.COMPLIANCE_CHECK, 3L, 2L, 1234.5)));

        List<AdminStatsResponse.AiUsage> usage = service.stats(null, null).aiUsage();

        assertThat(usage).extracting(AdminStatsResponse.AiUsage::feature).containsExactly(
                AiFeature.PRODUCT_RESEARCH, AiFeature.CONTENT_GENERATION, AiFeature.COMPLIANCE_CHECK,
                AiFeature.COMPLIANCE_SUGGEST,                  // V2.13: thêm Gợi ý sửa
                AiFeature.CHATBOT);                            // V2.15: thêm chatbot ở cuối
        assertThat(usage).hasSize(5);
        assertThat(usage.get(3)).isEqualTo(new AdminStatsResponse.AiUsage(AiFeature.COMPLIANCE_SUGGEST, 0, 0, 0, null, null));
        assertThat(usage.get(4)).isEqualTo(new AdminStatsResponse.AiUsage(AiFeature.CHATBOT, 0, 0, 0, null, null));
        assertThat(usage.get(0)).isEqualTo(new AdminStatsResponse.AiUsage(AiFeature.PRODUCT_RESEARCH, 0, 0, 0, null, null));
        assertThat(usage.get(2)).isEqualTo(new AdminStatsResponse.AiUsage(AiFeature.COMPLIANCE_CHECK, 3, 2, 1,
                new BigDecimal("66.67"), 1235L));
    }

    @Test
    void successRate_roundingAndBoundaries() {
        assertThat(AdminStatsService.toAiUsage(AiFeature.PRODUCT_RESEARCH, new Row(AiFeature.PRODUCT_RESEARCH, 3L, 1L, 10.0))
                .successRate()).isEqualTo(new BigDecimal("33.33"));
        assertThat(AdminStatsService.toAiUsage(AiFeature.PRODUCT_RESEARCH, new Row(AiFeature.PRODUCT_RESEARCH, 8L, 8L, 10.0))
                .successRate()).isEqualTo(new BigDecimal("100.00"));
        // Có lượt gọi nhưng toàn lỗi: 0.00 (khác null của "chưa có lượt gọi")
        assertThat(AdminStatsService.toAiUsage(AiFeature.PRODUCT_RESEARCH, new Row(AiFeature.PRODUCT_RESEARCH, 4L, 0L, 10.0))
                .successRate()).isEqualTo(new BigDecimal("0.00"));
    }
}
