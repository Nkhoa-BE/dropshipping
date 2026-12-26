package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.compliance.ComplianceSuggestionResponse;
import com.dropshipassistant.backend.dto.compliance.SuggestionItem;
import com.dropshipassistant.backend.dto.compliance.SuggestionWarningDetail;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceRequest;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceSuggestResponse;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.springframework.web.client.ResourceAccessException;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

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
 * API #61 Gợi ý sửa (Contract V2.13, A.10, C.4). Dùng AiGateway thật (client, logger giả) để bước kiểm hợp đồng và
 * ghi ai_usage_logs chạy đúng như khi vận hành. Phản hồi AI dựng từ JSON thật bằng JsonMapper, để kiểm đúng
 * khác biệt "thiếu khóa suggestion" (sai) và "suggestion: null" (hợp lệ) như khi Jackson đọc response HTTP.
 */
class ComplianceSuggestionServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long CONTENT_ID = 10L;
    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    /** Nội dung của ví dụ C.4 (tiếng Việt có dấu, dạng NFC: mỗi chữ có dấu là 1 code point). */
    private static final String TITLE = "Nhẫn bạc giảm giá";
    private static final String DESCRIPTION = "Nhẫn bạc 925 sáng bóng. Gọi hotline 0912 345 678 để đặt hàng! "
            + "Xem thêm tại https://shop.vn/nhan ngay.\nHàng có sẵn.";
    private static final String MSG_CONTACT = "Nội dung không được chứa số điện thoại, tài khoản mạng xã hội hay đường link dẫn khách ra ngoài sàn.";

    /** Response 200 của ví dụ 1 ở C.4 (nguyên văn vị trí và câu sửa). */
    private static final String C4_EXAMPLE = """
            { "contentId": 10, "status": "ERROR", "warningDetails": [
              { "field": "title", "itemIndex": null, "message": "Tiêu đề không được chứa từ khuyến mãi.", "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "source": "RULE", "matched": "giảm giá", "start": 9, "end": 17,
                "suggestion": { "text": "Nhẫn bạc thời trang", "start": 0, "end": 17 } },
              { "field": "description", "itemIndex": null, "message": "%1$s", "ruleCode": "CONTACT-INFO-KEYWORD", "source": "RULE", "matched": "hotline", "start": 28, "end": 35,
                "suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 } },
              { "field": "description", "itemIndex": null, "message": "%1$s", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "0912 345 678", "start": 36, "end": 48,
                "suggestion": { "text": "Nhắn tin qua Shopee Chat để được hỗ trợ đặt hàng!", "start": 24, "end": 61 } },
              { "field": "description", "itemIndex": null, "message": "%1$s", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": "https://", "start": 75, "end": 83,
                "suggestion": { "text": "", "start": 62, "end": 101 } },
              { "field": "keywords", "itemIndex": 1, "message": "Không được dùng từ khóa fake.", "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "source": "RULE", "matched": "fake", "start": 5, "end": 9,
                "suggestion": { "text": "nhẫn", "start": 0, "end": 9 } }
            ] }
            """.formatted(MSG_CONTACT);

    private ContentRepository contentRepository;
    private ComplianceCheckRepository checkRepository;
    private AiServiceClient client;
    private AiUsageLogger logger;
    private ComplianceSuggestionService service;

    @BeforeEach
    void setUp() {
        contentRepository = mock(ContentRepository.class);
        ComplianceRuleRepository ruleRepository = mock(ComplianceRuleRepository.class);
        checkRepository = mock(ComplianceCheckRepository.class);
        client = mock(AiServiceClient.class);
        logger = mock(AiUsageLogger.class);
        AiGateway gateway = new AiGateway(client, logger);
        service = new ComplianceSuggestionService(
                new ComplianceService(contentRepository, ruleRepository, checkRepository, gateway, MAPPER), gateway);

        storedContent(TITLE, DESCRIPTION, "nhẫn bạc, hàng fake", "#nhanbac");
        when(ruleRepository.findByActiveTrue()).thenReturn(List.of(
                rule("CONTACT-INFO-KEYWORD", RuleSeverity.ERROR),
                rule("CONTACT-INFO-REGEX", RuleSeverity.ERROR),
                rule("TITLE-PROMO-WORD-KEYWORD-ERROR", RuleSeverity.ERROR),
                rule("COUNTERFEIT-KEYWORD-ERROR", RuleSeverity.WARNING)));
    }

    private void storedContent(String title, String description, String keywords, String hashtags) {
        Content content = Content.builder().id(CONTENT_ID).title(title).description(description)
                .keywords(keywords).hashtags(hashtags).build();
        when(contentRepository.findByIdAndProductUserId(CONTENT_ID, USER_ID)).thenReturn(Optional.of(content));
    }

    private static ComplianceRule rule(String code, RuleSeverity severity) {
        return ComplianceRule.builder().ruleCode(code).ruleType(RuleType.KEYWORD).keywords("[\"x\"]")
                .fields(null).exceptions(null).severity(severity).message("m").build();
    }

    private void aiReturnsJson(String json) {
        when(client.post(eq(AiEndpoint.COMPLIANCE_SUGGEST), any(), eq(AiComplianceSuggestResponse.class)))
                .thenReturn(MAPPER.readValue(json, AiComplianceSuggestResponse.class));
    }

    /** Một cảnh báo; suggestionPart là phần JSON sau message (rỗng = thiếu khóa suggestion). */
    private static String oneWarning(String field, Integer itemIndex, String ruleCode, String suggestionPart) {
        return """
                { "contentId": 10, "status": "ERROR", "warningDetails": [
                  { "field": "%s", "itemIndex": %s, "message": "m", "ruleCode": "%s", "source": "RULE", "matched": null, "start": null, "end": null%s }
                ] }
                """.formatted(field, itemIndex, ruleCode, suggestionPart.isEmpty() ? "" : ", " + suggestionPart);
    }

    private static String titleWarning(String suggestionPart) {
        return oneWarning("title", null, "TITLE-PROMO-WORD-KEYWORD-ERROR", suggestionPart);
    }

    private void assertInvalidAndNotSaved() {
        assertThatThrownBy(() -> service.suggest(USER_ID, CONTENT_ID))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.AI_SERVICE_ERROR);
                    assertThat(ex.getLogCode()).isEqualTo("AI_INVALID_RESPONSE");
                });
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(false), eq("AI_INVALID_RESPONSE"), anyInt());
        verifyNoSideEffects();
    }

    /** #61 không lưu ComplianceCheck và không đổi Content (không gọi save nào). */
    private void verifyNoSideEffects() {
        verify(checkRepository, never()).save(any());
        verify(contentRepository, never()).save(any());
    }

    // ===== 200 =====

    @Test
    void suggest_c4Example_returnsSuggestionsWithSeverity_logsSuccess_savesNothing() {
        aiReturnsJson(C4_EXAMPLE);

        ComplianceSuggestionResponse result = service.suggest(USER_ID, CONTENT_ID);

        // Request dựng y như #25: nội dung đã lưu, keywords/hashtags tách thành mảng, quy tắc đang bật
        ArgumentCaptor<AiComplianceRequest> req = ArgumentCaptor.forClass(AiComplianceRequest.class);
        verify(client).post(eq(AiEndpoint.COMPLIANCE_SUGGEST), req.capture(), eq(AiComplianceSuggestResponse.class));
        assertThat(req.getValue().contentId()).isEqualTo(CONTENT_ID);
        assertThat(req.getValue().title()).isEqualTo(TITLE);
        assertThat(req.getValue().description()).isEqualTo(DESCRIPTION);
        assertThat(req.getValue().keywords()).containsExactly("nhẫn bạc", "hàng fake");
        assertThat(req.getValue().hashtags()).containsExactly("#nhanbac");
        assertThat(req.getValue().rules()).hasSize(4);

        assertThat(result.contentId()).isEqualTo(CONTENT_ID);
        assertThat(result.status()).isEqualTo(ComplianceStatus.ERROR);
        assertThat(result.warningDetails()).hasSize(5);
        assertThat(result.warningDetails().get(0).suggestion()).isEqualTo(new SuggestionItem("Nhẫn bạc thời trang", 0, 17));
        // Hai cảnh báo cùng câu dùng chung một câu sửa
        assertThat(result.warningDetails().get(1).suggestion()).isEqualTo(result.warningDetails().get(2).suggestion());
        assertThat(DESCRIPTION.substring(24, 61)).isEqualTo("Gọi hotline 0912 345 678 để đặt hàng!");
        assertThat(result.warningDetails().get(3).suggestion()).isEqualTo(new SuggestionItem("", 62, 101));
        // severity gắn như #25: theo quy tắc đã gửi (COUNTERFEIT là WARNING trong bộ quy tắc của test)
        assertThat(result.warningDetails()).extracting(SuggestionWarningDetail::severity).containsExactly(
                RuleSeverity.ERROR, RuleSeverity.ERROR, RuleSeverity.ERROR, RuleSeverity.ERROR, RuleSeverity.WARNING);

        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(true), isNull(), anyInt());
        verifyNoSideEffects();
    }

    @Test
    void suggest_nullSuggestion_isValid_andKeyKeptInJson() {
        aiReturnsJson(titleWarning("\"suggestion\": null"));

        ComplianceSuggestionResponse result = service.suggest(USER_ID, CONTENT_ID);

        assertThat(result.warningDetails()).hasSize(1);
        assertThat(result.warningDetails().get(0).suggestion()).isNull();
        assertThat(result.warningDetails().get(0).severity()).isEqualTo(RuleSeverity.ERROR);
        // Contract: khóa suggestion luôn có mặt, kể cả khi null
        assertThat(MAPPER.writeValueAsString(result)).contains("\"suggestion\":null").contains("\"severity\":\"ERROR\"");
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(true), isNull(), anyInt());
        verifyNoSideEffects();
    }

    @Test
    void suggest_safe_noWarnings() {
        aiReturnsJson("{ \"contentId\": 10, \"status\": \"SAFE\", \"warningDetails\": [] }");

        ComplianceSuggestionResponse result = service.suggest(USER_ID, CONTENT_ID);

        assertThat(result.status()).isEqualTo(ComplianceStatus.SAFE);
        assertThat(result.warningDetails()).isEmpty();
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(true), isNull(), anyInt());
        verifyNoSideEffects();
    }

    @Test
    void suggest_boundaries_valid() {
        // title đúng 255 ký tự; description "" (xóa câu); keywords "" (xóa phần tử), end = độ dài phần tử
        String json = """
                { "contentId": 10, "status": "ERROR", "warningDetails": [
                  { "field": "title", "itemIndex": null, "message": "m", "ruleCode": "TITLE-PROMO-WORD-KEYWORD-ERROR", "source": "RULE", "matched": null, "start": null, "end": null,
                    "suggestion": { "text": "%s", "start": 0, "end": 17 } },
                  { "field": "description", "itemIndex": null, "message": "m", "ruleCode": "CONTACT-INFO-REGEX", "source": "RULE", "matched": null, "start": null, "end": null,
                    "suggestion": { "text": "", "start": 62, "end": 101 } },
                  { "field": "keywords", "itemIndex": 1, "message": "m", "ruleCode": "COUNTERFEIT-KEYWORD-ERROR", "source": "RULE", "matched": null, "start": null, "end": null,
                    "suggestion": { "text": "", "start": 0, "end": 9 } }
                ] }
                """.formatted("a".repeat(255));
        aiReturnsJson(json);

        assertThat(service.suggest(USER_ID, CONTENT_ID).warningDetails()).hasSize(3);
    }

    // ===== Sai hợp đồng → 502, log AI_INVALID_RESPONSE, không lưu =====

    static Stream<Arguments> invalidSuggestions() {
        return Stream.of(
                Arguments.of("thiếu khóa suggestion", titleWarning("")),
                Arguments.of("suggestion là chuỗi", titleWarning("\"suggestion\": \"Nhẫn bạc\"")),
                Arguments.of("suggestion là mảng", titleWarning("\"suggestion\": []")),
                Arguments.of("text là số", titleWarning("\"suggestion\": { \"text\": 5, \"start\": 0, \"end\": 17 }")),
                Arguments.of("thiếu text", titleWarning("\"suggestion\": { \"start\": 0, \"end\": 17 }")),
                Arguments.of("text null", titleWarning("\"suggestion\": { \"text\": null, \"start\": 0, \"end\": 17 }")),
                Arguments.of("start là chuỗi", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": \"0\", \"end\": 17 }")),
                Arguments.of("start số thực", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": 1.5, \"end\": 17 }")),
                Arguments.of("thiếu end", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": 0 }")),
                Arguments.of("end vượt kiểu int", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": 0, \"end\": 99999999999 }")),
                Arguments.of("start < 0", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": -1, \"end\": 17 }")),
                Arguments.of("start > end", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": 9, \"end\": 3 }")),
                Arguments.of("end vượt độ dài title (17)", titleWarning("\"suggestion\": { \"text\": \"x\", \"start\": 0, \"end\": 18 }")),
                Arguments.of("text rỗng ở title", titleWarning("\"suggestion\": { \"text\": \"\", \"start\": 0, \"end\": 17 }")),
                Arguments.of("title dài 256", titleWarning("\"suggestion\": { \"text\": \"" + "a".repeat(256) + "\", \"start\": 0, \"end\": 17 }")),
                Arguments.of("description dài 1001", oneWarning("description", null, "CONTACT-INFO-REGEX",
                        "\"suggestion\": { \"text\": \"" + "a".repeat(1001) + "\", \"start\": 24, \"end\": 61 }")),
                Arguments.of("keywords dài 101", oneWarning("keywords", 1, "COUNTERFEIT-KEYWORD-ERROR",
                        "\"suggestion\": { \"text\": \"" + "a".repeat(101) + "\", \"start\": 0, \"end\": 9 }")),
                Arguments.of("end vượt độ dài phần tử keywords[1] (9)", oneWarning("keywords", 1, "COUNTERFEIT-KEYWORD-ERROR",
                        "\"suggestion\": { \"text\": \"nhẫn\", \"start\": 0, \"end\": 10 }")),
                Arguments.of("itemIndex ngoài danh sách hashtags đã gửi", oneWarning("hashtags", 3, "COUNTERFEIT-KEYWORD-ERROR",
                        "\"suggestion\": { \"text\": \"#x\", \"start\": 0, \"end\": 1 }")),
                // Phần giống C.3 vẫn được kiểm như #25
                Arguments.of("ruleCode không có trong quy tắc đã gửi", oneWarning("title", null, "KHONG-CO", "\"suggestion\": null")));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("invalidSuggestions")
    void suggest_invalidContract_502_invalidResponse_notSaved(String caseName, String json) {
        aiReturnsJson(json);
        assertInvalidAndNotSaved();
    }

    // ===== Đếm theo code point =====

    @Test
    void suggest_emoji_lengthCountedInCodePoints() {
        // 💍 là 1 code point nhưng 2 đơn vị UTF-16: title dài 15 code point, String.length() = 16
        String title = "Nhẫn 💍 giảm giá";
        storedContent(title, DESCRIPTION, "nhẫn bạc, hàng fake", "#nhanbac");
        int codePoints = title.codePointCount(0, title.length());
        assertThat(codePoints).isEqualTo(15);
        assertThat(title.length()).isEqualTo(16);

        // end = số code point: hợp lệ; text gồm 255 emoji (510 đơn vị UTF-16) vẫn đúng giới hạn 255
        aiReturnsJson(titleWarning("\"suggestion\": { \"text\": \"" + "💍".repeat(255) + "\", \"start\": 0, \"end\": 15 }"));
        ComplianceSuggestionResponse ok = service.suggest(USER_ID, CONTENT_ID);
        assertThat(ok.warningDetails().get(0).suggestion().end()).isEqualTo(15);
    }

    @Test
    void suggest_emoji_endByUtf16Length_isInvalid() {
        String title = "Nhẫn 💍 giảm giá";
        storedContent(title, DESCRIPTION, "nhẫn bạc, hàng fake", "#nhanbac");

        // end = String.length() (16) vượt 15 code point → sai hợp đồng
        aiReturnsJson(titleWarning("\"suggestion\": { \"text\": \"Nhẫn 💍\", \"start\": 0, \"end\": 16 }"));
        assertInvalidAndNotSaved();
    }

    // ===== Lỗi phía AI Service =====

    @Test
    void suggest_aiUnavailable503_logsAndNotSaved() {
        when(client.post(eq(AiEndpoint.COMPLIANCE_SUGGEST), any(), eq(AiComplianceSuggestResponse.class)))
                .thenThrow(AiServiceException.unavailable(null));

        assertThatThrownBy(() -> service.suggest(USER_ID, CONTENT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE);
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(false), eq("AI_SERVICE_UNAVAILABLE"), anyInt());
        verifyNoSideEffects();
    }

    @Test
    void suggest_timeout_503() {
        when(client.post(eq(AiEndpoint.COMPLIANCE_SUGGEST), any(), eq(AiComplianceSuggestResponse.class)))
                .thenThrow(AiServiceException.unavailable(new ResourceAccessException("Read timed out")));

        assertThatThrownBy(() -> service.suggest(USER_ID, CONTENT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE);
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(false), eq("AI_SERVICE_UNAVAILABLE"), anyInt());
        verifyNoSideEffects();
    }

    @Test
    void suggest_ai422_502() {
        // AiServiceClient đổi 422 của /compliance/suggest thành AiServiceException.error (xem AiServiceClientTest)
        when(client.post(eq(AiEndpoint.COMPLIANCE_SUGGEST), any(), eq(AiComplianceSuggestResponse.class)))
                .thenThrow(AiServiceException.error(null));

        assertThatThrownBy(() -> service.suggest(USER_ID, CONTENT_ID))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.AI_SERVICE_ERROR);
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR");
                });
        verify(logger).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_SUGGEST), eq(false), eq("AI_SERVICE_ERROR"), anyInt());
        verifyNoSideEffects();
    }

    @Test
    void suggest_notOwned_404_noAiCall_noLog() {
        assertThatThrownBy(() -> service.suggest(99L, CONTENT_ID))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verifyNoInteractions(client, logger);
        verifyNoSideEffects();
    }
}
