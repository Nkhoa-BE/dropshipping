package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.compliance.ComplianceCheckResponse;
import com.dropshipassistant.backend.dto.compliance.WarningDetail;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceRequest;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceResponse;
import com.dropshipassistant.backend.entity.ComplianceCheck;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.ComplianceStatus;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ComplianceCheckRepository;
import com.dropshipassistant.backend.repository.ComplianceRuleRepository;
import com.dropshipassistant.backend.repository.ContentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra logic API #25, #26: dựng request đúng C.3, chặn IDOR, phản hồi sai hợp đồng thì 502 và không lưu.
 * Dùng AiGateway thật (client, logger giả) để responseValidator chạy đúng như khi vận hành.
 */
class ComplianceServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long CONTENT_ID = 10L;
    private static final java.util.Set<String> CODES = java.util.Set.of("CONTACT-INFO-REGEX", "X");

    private ContentRepository contentRepository;
    private ComplianceRuleRepository ruleRepository;
    private ComplianceCheckRepository checkRepository;
    private AiServiceClient client;
    private AiUsageLogger logger;
    private ComplianceService service;

    @BeforeEach
    void setUp() {
        contentRepository = mock(ContentRepository.class);
        ruleRepository = mock(ComplianceRuleRepository.class);
        checkRepository = mock(ComplianceCheckRepository.class);
        client = mock(AiServiceClient.class);
        logger = mock(AiUsageLogger.class);
        service = new ComplianceService(contentRepository, ruleRepository, checkRepository,
                new AiGateway(client, logger), JsonMapper.builder().build());

        Content content = Content.builder().id(CONTENT_ID).title("Nhẫn bạc")
                .description("Gọi 0912 345 678").keywords("nhẫn bạc, nhẫn thời trang, ").hashtags(null).build();
        when(contentRepository.findByIdAndProductUserId(CONTENT_ID, USER_ID)).thenReturn(Optional.of(content));
        when(ruleRepository.findByActiveTrue()).thenReturn(List.of(ComplianceRule.builder()
                .ruleCode("CONTACT-INFO-REGEX").ruleType(RuleType.REGEX).keywords("[\"0\\\\d{9}\"]")
                .fields(null).exceptions(null).severity(RuleSeverity.ERROR).message("Không chứa số điện thoại").build()));
        when(checkRepository.save(any(ComplianceCheck.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private void aiReturns(AiComplianceResponse response) {
        when(client.post(eq(AiEndpoint.COMPLIANCE_CHECK), any(), eq(AiComplianceResponse.class))).thenReturn(response);
    }

    private static WarningDetail ruleWarning() {
        return new WarningDetail("description", null, "Không chứa số điện thoại", "CONTACT-INFO-REGEX",
                "RULE", "0912 345 678", 4, 16, null);
    }

    @Test
    void check_success_buildsRequestAndSaves() {
        aiReturns(new AiComplianceResponse(CONTENT_ID, ComplianceStatus.ERROR, List.of(ruleWarning())));

        ComplianceCheckResponse result = service.check(USER_ID, CONTENT_ID);

        ArgumentCaptor<AiComplianceRequest> req = ArgumentCaptor.forClass(AiComplianceRequest.class);
        verify(client).post(eq(AiEndpoint.COMPLIANCE_CHECK), req.capture(), eq(AiComplianceResponse.class));
        assertThat(req.getValue().keywords()).containsExactly("nhẫn bạc", "nhẫn thời trang");
        assertThat(req.getValue().hashtags()).isEmpty();
        assertThat(req.getValue().rules().get(0).keywords()).containsExactly("0\\d{9}");
        assertThat(req.getValue().rules().get(0).fields()).isNull();
        assertThat(req.getValue().rules().get(0).exceptions()).isEmpty();

        assertThat(result.status()).isEqualTo(ComplianceStatus.ERROR);
        assertThat(result.contentId()).isEqualTo(CONTENT_ID);
        assertThat(result.warningDetails()).contains("\"ruleCode\":\"CONTACT-INFO-REGEX\"");
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_CHECK), eq(true), isNull(), anyInt());
    }

    @Test
    void check_notOwned_404_withoutCallingAi() {
        assertThatThrownBy(() -> service.check(99L, CONTENT_ID))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verifyNoInteractions(client, logger);
        verify(checkRepository, never()).save(any());
    }

    @Test
    void check_safeButHasWarnings_502_notSaved() {
        aiReturns(new AiComplianceResponse(CONTENT_ID, ComplianceStatus.SAFE, List.of(ruleWarning())));

        assertThatThrownBy(() -> service.check(USER_ID, CONTENT_ID)).isInstanceOf(AiServiceException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.AI_SERVICE_ERROR);
        verify(checkRepository, never()).save(any());
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_CHECK), eq(false), eq("AI_INVALID_RESPONSE"), anyInt());
    }

    @Test
    void check_contentIdMismatch_502_notSaved() {
        aiReturns(new AiComplianceResponse(11L, ComplianceStatus.SAFE, List.of()));

        assertThatThrownBy(() -> service.check(USER_ID, CONTENT_ID)).isInstanceOf(AiServiceException.class);
        verify(checkRepository, never()).save(any());
    }

    @Test
    void check_aiUnavailable_503_notSaved() {
        when(client.post(eq(AiEndpoint.COMPLIANCE_CHECK), any(), eq(AiComplianceResponse.class)))
                .thenThrow(AiServiceException.unavailable(null));

        assertThatThrownBy(() -> service.check(USER_ID, CONTENT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE);
        verify(checkRepository, never()).save(any());
    }

    @Test
    void history_notOwned_404() {
        assertThatThrownBy(() -> service.history(99L, CONTENT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verify(checkRepository, never()).findByContentIdOrderByCheckedAtDescIdDesc(any());
    }

    @Test
    void validate_rejectsBadDetails() {
        // LLM không được có ruleCode
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.WARNING, List.of(new WarningDetail("title", null, "m", "X", "LLM", null, null, null, null)))))
                .isInstanceOf(AiServiceException.class);
        // keywords phải có itemIndex
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.WARNING, List.of(new WarningDetail("keywords", null, "m", "X", "RULE", null, null, null, null)))))
                .isInstanceOf(AiServiceException.class);
        // source lạ
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.WARNING, List.of(new WarningDetail("title", null, "m", null, "AI", null, null, null, null)))))
                .isInstanceOf(AiServiceException.class);
        // hợp lệ: LLM trên hashtags phần tử 0
        ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID, ComplianceStatus.WARNING,
                List.of(new WarningDetail("hashtags", 0, "m", null, "LLM", null, null, null, null))));
    }

    // ===== Bước 12d: severity và vị trí cho cảnh báo LLM (Contract C.3, V2.4 dòng 14–15) =====

    @Test
    void check_storesSeverity_ruleFromSentRules_llmFixedWarning_overridesAiValue() {
        WarningDetail llm = new WarningDetail("title", null, "Có thể gây hiểu nhầm", null, "LLM", null, null, null,
                RuleSeverity.ERROR);                       // AI tự gửi ERROR cho LLM: phải bị ghi đè thành WARNING
        aiReturns(new AiComplianceResponse(CONTENT_ID, ComplianceStatus.ERROR, List.of(ruleWarning(), llm)));

        ComplianceCheckResponse result = service.check(USER_ID, CONTENT_ID);

        assertThat(result.warningDetails())
                .contains("\"ruleCode\":\"CONTACT-INFO-REGEX\"")
                .contains("\"severity\":\"ERROR\"")          // quy tắc CONTACT-INFO-REGEX mức ERROR
                .contains("\"severity\":\"WARNING\"");       // cảnh báo LLM
        List<WarningDetail> withSeverity = ComplianceService.withSeverity(List.of(ruleWarning(), llm),
                java.util.Map.of("CONTACT-INFO-REGEX", RuleSeverity.ERROR));
        assertThat(withSeverity).extracting(WarningDetail::severity)
                .containsExactly(RuleSeverity.ERROR, RuleSeverity.WARNING);
    }

    @Test
    void check_unknownRuleCode_502_invalidResponse_notSaved() {
        aiReturns(new AiComplianceResponse(CONTENT_ID, ComplianceStatus.ERROR, List.of(
                new WarningDetail("description", null, "m", "KHONG-CO", "RULE", null, null, null, null))));

        assertThatThrownBy(() -> service.check(USER_ID, CONTENT_ID))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getLogCode()).isEqualTo("AI_INVALID_RESPONSE"));
        verify(checkRepository, never()).save(any());
    }

    @Test
    void validate_llmPosition_allOrNone() {
        // Đủ cả ba (AI Service tìm thấy nguyên văn câu trích): hợp lệ
        ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID, ComplianceStatus.WARNING,
                List.of(new WarningDetail("description", null, "m", null, "LLM", "giúp cải thiện sức khỏe", 52, 75, null))));
        // Có matched nhưng thiếu vị trí
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.WARNING, List.of(new WarningDetail("description", null, "m", null, "LLM", "abc", null, null, null)))))
                .isInstanceOf(AiServiceException.class);
        // Có vị trí nhưng thiếu matched
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.WARNING, List.of(new WarningDetail("description", null, "m", null, "LLM", null, 1, 3, null)))))
                .isInstanceOf(AiServiceException.class);
        // start > end
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.WARNING, List.of(new WarningDetail("description", null, "m", null, "LLM", "abc", 9, 3, null)))))
                .isInstanceOf(AiServiceException.class);
        // Chỉ có start, thiếu end (áp cho mọi nguồn)
        assertThatThrownBy(() -> ComplianceService.validateResponse(CONTENT_ID, CODES, new AiComplianceResponse(CONTENT_ID,
                ComplianceStatus.ERROR, List.of(new WarningDetail("description", null, "m", "X", "RULE", "abc", 3, null, null)))))
                .isInstanceOf(AiServiceException.class);
    }
}
