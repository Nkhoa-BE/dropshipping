package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.chat.ChatExchangeResponse;
import com.dropshipassistant.backend.dto.chat.ChatMessageRequest;
import com.dropshipassistant.backend.dto.chat.ChatMessageResponse;
import com.dropshipassistant.backend.dto.chat.SuggestedProductItem;
import com.dropshipassistant.backend.dto.chat.ai.AiChatRequest;
import com.dropshipassistant.backend.dto.dashboard.AlertType;
import com.dropshipassistant.backend.dto.dashboard.DashboardAlertResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardSnapshot;
import com.dropshipassistant.backend.dto.dashboard.ProductPerformanceResponse;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.entity.ChatMessage;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.ChatRole;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.ChatMessageRepository;
import com.dropshipassistant.backend.repository.ProductAnalysisRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Limit;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Chatbot #62–#64 (Contract V2.15, A.13). Dùng AiGateway thật (client, logger giả) để bước kiểm response C.5 và ghi
 * ai_usage_logs CHATBOT chạy như khi vận hành; response AI dựng từ JSON thật (phân biệt thiếu khóa, null, sai kiểu).
 * Lỗi 400 của #62 nằm ở tầng web (@Valid, ChatApiWebTest) nên không tới service và không được đếm.
 */
class ChatServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long PRODUCT_ID = 15L;
    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    /** Tên dài để 20 sản phẩm + vài cảnh báo vượt 5000 ký tự JSON. */
    private static final String LONG_NAME = "Sản phẩm có tên khá dài để vượt giới hạn ".repeat(3).strip();

    private static final String OK = """
            { "answer": "Mỗi đơn bạn lãi 150.000 đ. Con số này chưa tính phí vận chuyển, quảng cáo và phí sàn.",
              "inScope": true,
              "sources": ["Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng"],
              "suggestedProducts": [
                { "referenceId": "1729371042873456640", "name": "Nhẫn bạc đính đá zircon", "overallScore": 60.33 },
                { "referenceId": "999", "name": "Không có trong Kho", "overallScore": 12 } ] }
            """;

    private ChatMessageRepository chatRepository;
    private ProductRepository productRepository;
    private ProductAnalysisRepository analysisRepository;
    private CatalogProductRepository catalogRepository;
    private DashboardService dashboardService;
    private AiServiceClient client;
    private AiUsageLogger logger;
    private ChatService service;

    @BeforeEach
    void setUp() {
        chatRepository = mock(ChatMessageRepository.class);
        productRepository = mock(ProductRepository.class);
        analysisRepository = mock(ProductAnalysisRepository.class);
        catalogRepository = mock(CatalogProductRepository.class);
        UserRepository userRepository = mock(UserRepository.class);
        dashboardService = mock(DashboardService.class);
        client = mock(AiServiceClient.class);
        logger = mock(AiUsageLogger.class);
        service = new ChatService(chatRepository, productRepository, analysisRepository, catalogRepository,
                userRepository, dashboardService, new ChatRateLimiter(5), new AiGateway(client, logger), MAPPER);

        when(userRepository.getReferenceById(USER_ID)).thenReturn(User.builder().id(USER_ID).build());
        when(dashboardService.chatSnapshot(USER_ID)).thenReturn(snapshot(1, 1, "Túi đeo chéo"));
        when(chatRepository.findTop6ByUserIdOrderByIdDesc(USER_ID)).thenReturn(List.of());
        when(catalogRepository.findByReferenceIdIn(any())).thenReturn(List.of(
                CatalogProduct.builder().id(12L).referenceId("1729371042873456640").build()));
        when(chatRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<ChatMessage> list = inv.getArgument(0);
            long id = 101;
            for (ChatMessage m : list) {
                m.setId(id++);
            }
            return list;
        });
        Product product = Product.builder().id(PRODUCT_ID).name("Nhẫn bạc đính đá").category("Nhẫn")
                .description("Nhẫn bạc 925").price(new BigDecimal("300000.00")).cost(new BigDecimal("150000.00")).build();
        when(productRepository.findByIdAndUserId(PRODUCT_ID, USER_ID)).thenReturn(Optional.of(product));
        when(analysisRepository.findByProductId(PRODUCT_ID)).thenReturn(Optional.of(
                ProductAnalysis.builder().overallScore(new BigDecimal("31.10")).build()));
    }

    private void aiReturns(String json) {
        when(client.post(eq(AiEndpoint.CHAT), any(), eq(JsonNode.class))).thenReturn(MAPPER.readTree(json));
    }

    private AiChatRequest sentRequest() {
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(client).post(eq(AiEndpoint.CHAT), captor.capture(), eq(JsonNode.class));
        return (AiChatRequest) captor.getValue();
    }

    @SuppressWarnings("unchecked")
    private List<ChatMessage> savedMessages() {
        ArgumentCaptor<List<ChatMessage>> captor = ArgumentCaptor.forClass(List.class);
        verify(chatRepository).saveAll(captor.capture());
        return captor.getValue();
    }

    private static ChatMessageRequest ask(String message, Long productId) {
        return new ChatMessageRequest(message, productId);
    }

    private static DashboardSnapshot snapshot(int products, int alerts, String name) {
        List<ProductPerformanceResponse> p = IntStream.range(0, products).mapToObj(i -> new ProductPerformanceResponse(
                (long) i + 1, name + " " + i, new BigDecimal("230000.00"), new BigDecimal("900000.00"),
                new BigDecimal(670000 - i), new BigDecimal("74.44"))).toList();
        List<DashboardAlertResponse> a = IntStream.range(0, alerts).mapToObj(i -> new DashboardAlertResponse(
                (long) 100 + i, name + " lỗ " + i, AlertType.LOSS, "Sản phẩm đang lỗ: chi phí lớn hơn doanh thu",
                new BigDecimal("500000.00"), new BigDecimal("300000.00"), new BigDecimal("-200000.00"),
                new BigDecimal("-66.67"))).toList();
        return new DashboardSnapshot(LocalDate.of(2026, 11, 17), LocalDate.of(2026, 12, 16),
                new DashboardSnapshot.Overview(products, new BigDecimal("1230000.00"), new BigDecimal("3400000.00"),
                        new BigDecimal("2170000.00"), new BigDecimal("63.82")), p, a);
    }

    // ===== #62: 200 =====

    @Test
    void send_200_savesUserAndAssistantInOneSaveAll_andLogsSuccess() {
        aiReturns(OK);

        ChatExchangeResponse r = service.send(USER_ID, ask("Sản phẩm này mỗi đơn tôi lời bao nhiêu?", PRODUCT_ID));

        List<ChatMessage> saved = savedMessages();
        assertThat(saved).extracting(ChatMessage::getRole).containsExactly(ChatRole.USER, ChatRole.ASSISTANT);
        assertThat(saved.get(0).getContent()).isEqualTo("Sản phẩm này mỗi đơn tôi lời bao nhiêu?");
        assertThat(saved.get(0).getInScope()).isNull();
        assertThat(saved.get(0).getSources()).isNull();
        assertThat(saved.get(0).getSuggestedProducts()).isNull();
        assertThat(saved.get(1).getInScope()).isTrue();
        assertThat(saved).allSatisfy(m -> assertThat(m.getProduct().getId()).isEqualTo(PRODUCT_ID));
        assertThat(saved.get(0).getCreatedAt()).isBeforeOrEqualTo(saved.get(1).getCreatedAt());

        ChatMessageResponse user = r.userMessage();
        assertThat(user.id()).isEqualTo(101L);
        assertThat(user.role()).isEqualTo(ChatRole.USER);
        assertThat(user.productId()).isEqualTo(PRODUCT_ID);
        assertThat(user.inScope()).isNull();
        assertThat(user.sources()).isEmpty();
        assertThat(user.suggestedProducts()).isEmpty();

        ChatMessageResponse assistant = r.assistantMessage();
        assertThat(assistant.id()).isEqualTo(102L);
        assertThat(assistant.content()).startsWith("Mỗi đơn bạn lãi 150.000 đ");
        assertThat(assistant.inScope()).isTrue();
        assertThat(assistant.sources()).containsExactly("Tài chính: lãi, lỗ, hòa vốn: Lãi một đơn hàng");
        assertThat(assistant.suggestedProducts()).containsExactly(
                new SuggestedProductItem("1729371042873456640", 12L, "Nhẫn bạc đính đá zircon", new BigDecimal("60.33")),
                new SuggestedProductItem("999", null, "Không có trong Kho", new BigDecimal("12")));

        verify(logger).record(eq(USER_ID), eq(AiFeature.CHATBOT), eq(true), isNull(), anyInt());
    }

    @Test
    void send_withProduct_sendsOnlySystemFields_andLatestScore() {
        aiReturns(OK);

        service.send(USER_ID, ask("Lời bao nhiêu?", PRODUCT_ID));

        AiChatRequest.Product p = sentRequest().product();
        assertThat(p).isEqualTo(new AiChatRequest.Product(PRODUCT_ID, "Nhẫn bạc đính đá", "Nhẫn", "Nhẫn bạc 925",
                new BigDecimal("300000.00"), new BigDecimal("150000.00"), null, new BigDecimal("31.10")));
        String json = MAPPER.writeValueAsString(sentRequest());
        assertThat(json).doesNotContain("shippingFee", "adCostPerOrder", "otherCostPerOrder", "platformFeePercent",
                "email", "userId");
    }

    @Test
    void send_withoutProduct_productNull_productIdNullInBothMessages() {
        aiReturns(OK);

        ChatExchangeResponse r = service.send(USER_ID, ask("Nên bán gì?", null));

        assertThat(sentRequest().product()).isNull();
        assertThat(sentRequest().dashboard()).isNotNull();
        assertThat(r.userMessage().productId()).isNull();
        assertThat(r.assistantMessage().productId()).isNull();
    }

    @Test
    void send_productNeverAnalyzed_overallScoreNull() {
        when(analysisRepository.findByProductId(PRODUCT_ID)).thenReturn(Optional.empty());
        aiReturns(OK);

        service.send(USER_ID, ask("Điểm sản phẩm này?", PRODUCT_ID));

        assertThat(sentRequest().product().overallScore()).isNull();
    }

    @Test
    void send_history_sixLatest_oldestFirst_lowercaseRoles() {
        // Repository trả 6 tin MỚI trước (id 16 → 11)
        List<ChatMessage> newestFirst = new ArrayList<>();
        for (long id = 16; id >= 11; id--) {
            newestFirst.add(ChatMessage.builder().id(id).role(id % 2 == 0 ? ChatRole.ASSISTANT : ChatRole.USER)
                    .content("tin " + id).build());
        }
        when(chatRepository.findTop6ByUserIdOrderByIdDesc(USER_ID)).thenReturn(newestFirst);
        aiReturns(OK);

        service.send(USER_ID, ask("Câu mới", null));

        assertThat(sentRequest().history()).containsExactly(
                new AiChatRequest.HistoryItem("user", "tin 11"),
                new AiChatRequest.HistoryItem("assistant", "tin 12"),
                new AiChatRequest.HistoryItem("user", "tin 13"),
                new AiChatRequest.HistoryItem("assistant", "tin 14"),
                new AiChatRequest.HistoryItem("user", "tin 15"),
                new AiChatRequest.HistoryItem("assistant", "tin 16"));
        assertThat(sentRequest().message()).isEqualTo("Câu mới");
    }

    @Test
    void send_historyEmpty_sendsEmptyArray() {
        aiReturns(OK);

        service.send(USER_ID, ask("Xin chào", null));

        assertThat(sentRequest().history()).isEmpty();
    }

    // ===== #62: 404, 429 =====

    @Test
    void send_productOfAnotherUser_404_aiNotCalled_nothingSaved() {
        when(productRepository.findByIdAndUserId(99L, USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.send(USER_ID, ask("Hỏi", 99L)))
                .isInstanceOfSatisfying(BusinessException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND));
        verify(client, never()).post(any(), any(), any());
        verify(chatRepository, never()).saveAll(anyList());
        verify(logger, never()).record(any(), any(), anyBoolean(), any(), anyInt());
    }

    /** Câu thứ 6 trong 60 giây → 429; lượt bị 404 vẫn được đếm. */
    @Test
    void send_sixthWithin60Seconds_429_404Counts() {
        when(productRepository.findByIdAndUserId(99L, USER_ID)).thenReturn(Optional.empty());
        aiReturns(OK);

        assertThatThrownBy(() -> service.send(USER_ID, ask("Hỏi", 99L))).isInstanceOf(BusinessException.class);
        for (int i = 0; i < 4; i++) {
            service.send(USER_ID, ask("Hỏi " + i, null));
        }
        assertThatThrownBy(() -> service.send(USER_ID, ask("Câu thứ 6", null)))
                .isInstanceOfSatisfying(BusinessException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.TOO_MANY_ATTEMPTS);
                    assertThat(ex.getMessage()).contains("tối đa 5 câu hỏi");
                });
        verify(client, times(4)).post(eq(AiEndpoint.CHAT), any(), eq(JsonNode.class));
    }

    /** Lượt AI lỗi cũng được đếm. */
    @Test
    void send_aiErrorsCount() {
        when(client.post(eq(AiEndpoint.CHAT), any(), eq(JsonNode.class))).thenThrow(AiServiceException.unavailable(null));
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> service.send(USER_ID, ask("Hỏi", null))).isInstanceOf(AiServiceException.class);
        }
        assertThatThrownBy(() -> service.send(USER_ID, ask("Hỏi", null)))
                .isInstanceOfSatisfying(BusinessException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.TOO_MANY_ATTEMPTS));
    }

    // ===== #62: AI Service lỗi =====

    static Stream<AiServiceException> aiFailures() {
        return Stream.of(
                AiServiceException.unauthorized(null),      // AI trả 401 → 502, log AI_UNAUTHORIZED
                AiServiceException.error(null),             // AI trả 422 INVALID_INPUT hoặc 500 → 502, log AI_SERVICE_ERROR
                AiServiceException.unavailable(null));      // AI trả 503 hoặc quá 60 giây → 503
    }

    @ParameterizedTest
    @MethodSource("aiFailures")
    void send_aiFails_sameErrorForUser_loggedWithCode_nothingSaved(AiServiceException failure) {
        when(client.post(eq(AiEndpoint.CHAT), any(), eq(JsonNode.class))).thenThrow(failure);

        assertThatThrownBy(() -> service.send(USER_ID, ask("Hỏi", PRODUCT_ID))).isSameAs(failure);

        verify(logger).record(eq(USER_ID), eq(AiFeature.CHATBOT), eq(false), eq(failure.getLogCode()), anyInt());
        verify(chatRepository, never()).saveAll(anyList());
    }

    // ===== #62: response sai hợp đồng → 502 AI_INVALID_RESPONSE =====

    static Stream<String> invalidResponses() {
        String fiveThousandAndOne = "a".repeat(5001);
        return Stream.of(
                "[]",
                "{ \"inScope\": true, \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": 123, \"inScope\": true, \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": \"   \", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": \"" + fiveThousandAndOne + "\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": \"true\", \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": null, \"sources\": [], \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": \"x\", \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [1], \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [\"\"], \"suggestedProducts\": [] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": {} }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [\"x\"] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [{ \"name\": \"n\", \"overallScore\": 1 }] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [{ \"referenceId\": \"1\", \"name\": \" \", \"overallScore\": 1 }] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [{ \"referenceId\": \"1\", \"name\": \"n\" }] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [{ \"referenceId\": \"1\", \"name\": \"n\", \"overallScore\": \"60\" }] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [{ \"referenceId\": \"1\", \"name\": \"n\", \"overallScore\": 100.01 }] }",
                "{ \"answer\": \"a\", \"inScope\": true, \"sources\": [], \"suggestedProducts\": [{ \"referenceId\": \"1\", \"name\": \"n\", \"overallScore\": -1 }] }");
    }

    @ParameterizedTest
    @MethodSource("invalidResponses")
    void send_invalidResponse_502_loggedInvalidResponse_nothingSaved(String json) {
        aiReturns(json);

        assertThatThrownBy(() -> service.send(USER_ID, ask("Hỏi", null)))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.AI_SERVICE_ERROR);
                    assertThat(ex.getLogCode()).isEqualTo("AI_INVALID_RESPONSE");
                });
        verify(logger).record(eq(USER_ID), eq(AiFeature.CHATBOT), eq(false), eq("AI_INVALID_RESPONSE"), anyInt());
        verify(chatRepository, never()).saveAll(anyList());
    }

    /** Biên hợp lệ: answer đúng 5000 ký tự (đếm theo code point, emoji tính 1), mảng rỗng, điểm 0 và 100, inScope false. */
    @Test
    void send_boundaryValues_accepted() {
        String answer = "😀".repeat(5000);
        aiReturns("{ \"answer\": \"" + answer + "\", \"inScope\": false, \"sources\": [], \"suggestedProducts\": ["
                + "{ \"referenceId\": \"1\", \"name\": \"n\", \"overallScore\": 0 },"
                + "{ \"referenceId\": \"2\", \"name\": \"m\", \"overallScore\": 100 }] }");

        ChatExchangeResponse r = service.send(USER_ID, ask("Thời tiết hôm nay?", null));

        assertThat(r.assistantMessage().inScope()).isFalse();
        assertThat(r.assistantMessage().content()).isEqualTo(answer);
        assertThat(r.assistantMessage().sources()).isEmpty();
    }

    // ===== Dashboard gửi kèm: JSON gọn ≤ 5000 ký tự =====

    @Test
    void fitDashboard_underLimit_unchanged() {
        DashboardSnapshot small = snapshot(3, 2, "SP");
        assertThat(service.fitDashboard(small)).isEqualTo(small);
    }

    @Test
    void fitDashboard_overLimit_dropsProductsFromEndFirst() {
        DashboardSnapshot full = snapshot(20, 3, LONG_NAME);
        assertThat(MAPPER.writeValueAsString(full).length()).isGreaterThan(ChatService.MAX_DASHBOARD_CHARS);

        DashboardSnapshot fitted = service.fitDashboard(full);

        assertThat(MAPPER.writeValueAsString(fitted).length()).isLessThanOrEqualTo(ChatService.MAX_DASHBOARD_CHARS);
        assertThat(fitted.alerts()).isEqualTo(full.alerts());
        assertThat(fitted.products()).isNotEmpty().isEqualTo(full.products().subList(0, fitted.products().size()));
        // Bớt đúng tới khi vừa: thêm lại 1 sản phẩm thì vượt
        assertThat(MAPPER.writeValueAsString(full.limit(fitted.products().size() + 1, 3)).length())
                .isGreaterThan(ChatService.MAX_DASHBOARD_CHARS);
        assertThat(fitted.from()).isEqualTo(full.from());
        assertThat(fitted.overview()).isEqualTo(full.overview());
    }

    @Test
    void fitDashboard_productsGoneStillOver_dropsAlertsFromEnd() {
        DashboardSnapshot full = snapshot(20, 40, LONG_NAME);

        DashboardSnapshot fitted = service.fitDashboard(full);

        assertThat(fitted.products()).isEmpty();
        assertThat(fitted.alerts()).isNotEmpty().isEqualTo(full.alerts().subList(0, fitted.alerts().size()));
        assertThat(MAPPER.writeValueAsString(fitted).length()).isLessThanOrEqualTo(ChatService.MAX_DASHBOARD_CHARS);
        assertThat(fitted.overview()).isEqualTo(full.overview());
    }

    @Test
    void send_dashboardSentIsTheFittedOne() {
        when(dashboardService.chatSnapshot(USER_ID)).thenReturn(snapshot(20, 3, LONG_NAME));
        aiReturns(OK);

        service.send(USER_ID, ask("Tháng này lời không?", null));

        assertThat(MAPPER.writeValueAsString(sentRequest().dashboard()).length())
                .isLessThanOrEqualTo(ChatService.MAX_DASHBOARD_CHARS);
    }

    // ===== #63, #64 =====

    @Test
    void list_newestN_returnedOldestFirst_userMessagesHaveEmptyArrays() {
        when(chatRepository.findByUserIdOrderByIdDesc(USER_ID, Limit.of(50))).thenReturn(List.of(
                ChatMessage.builder().id(102L).role(ChatRole.ASSISTANT).content("Trả lời").inScope(true)
                        .sources("[\"Đoạn A\"]")
                        .suggestedProducts("[{\"referenceId\":\"1\",\"catalogId\":null,\"name\":\"n\",\"overallScore\":60.33}]")
                        .build(),
                ChatMessage.builder().id(101L).role(ChatRole.USER).content("Hỏi").build()));

        List<ChatMessageResponse> r = service.list(USER_ID, null);

        assertThat(r).extracting(ChatMessageResponse::id).containsExactly(101L, 102L);
        assertThat(r.get(0).inScope()).isNull();
        assertThat(r.get(0).sources()).isEmpty();
        assertThat(r.get(0).suggestedProducts()).isEmpty();
        assertThat(r.get(1).sources()).containsExactly("Đoạn A");
        assertThat(r.get(1).suggestedProducts()).containsExactly(
                new SuggestedProductItem("1", null, "n", new BigDecimal("60.33")));
    }

    @Test
    void list_limitParsed() {
        service.list(USER_ID, "100");
        verify(chatRepository).findByUserIdOrderByIdDesc(USER_ID, Limit.of(100));
        service.list(USER_ID, "1");
        verify(chatRepository).findByUserIdOrderByIdDesc(USER_ID, Limit.of(1));
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "101", "-1", "abc", "1.5", "50x"})
    void list_invalidLimit_400(String limit) {
        assertThatThrownBy(() -> service.list(USER_ID, limit))
                .isInstanceOfSatisfying(BusinessException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
    }

    @Test
    void clear_deletesAllOfUser() {
        service.clear(USER_ID);
        verify(chatRepository).deleteByUserId(USER_ID);
    }
}
