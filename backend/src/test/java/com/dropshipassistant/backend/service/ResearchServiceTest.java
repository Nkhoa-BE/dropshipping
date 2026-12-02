package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.research.ProductAnalysisResponse;
import com.dropshipassistant.backend.dto.research.SimilarProduct;
import com.dropshipassistant.backend.dto.research.ai.AiResearchRequest;
import com.dropshipassistant.backend.dto.research.ai.AiResearchResponse;
import com.dropshipassistant.backend.dto.research.ai.ScoreBreakdownItem;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.dropshipassistant.backend.entity.ProductSupplier;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ProductAnalysisRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra logic #17, #18: request đúng C.1, làm tròn HALF_UP, kiểm tra phản hồi, rank (A.3), chặn IDOR.
 * Dùng AiGateway thật (client, logger giả) để responseValidator và việc ghi log chạy như vận hành.
 */
class ResearchServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long PRODUCT_ID = 15L;

    private ProductRepository productRepository;
    private ProductSupplierRepository productSupplierRepository;
    private ProductAnalysisRepository analysisRepository;
    private AiServiceClient client;
    private AiUsageLogger logger;
    private ResearchService service;
    private Product product;

    @BeforeEach
    void setUp() {
        productRepository = mock(ProductRepository.class);
        productSupplierRepository = mock(ProductSupplierRepository.class);
        analysisRepository = mock(ProductAnalysisRepository.class);
        client = mock(AiServiceClient.class);
        logger = mock(AiUsageLogger.class);
        service = new ResearchService(productRepository, productSupplierRepository, analysisRepository,
                new AiGateway(client, logger), JsonMapper.builder().build());

        product = Product.builder().id(PRODUCT_ID).name("Nhẫn bạc").category("Nhẫn")
                .price(new BigDecimal("350000.00")).cost(new BigDecimal("180000.00")).description("Nhẫn nữ").build();
        when(productRepository.findByIdAndUserId(PRODUCT_ID, USER_ID)).thenReturn(Optional.of(product));
        when(productSupplierRepository.findByProductIdOrderByCreatedAtDescIdDesc(PRODUCT_ID)).thenReturn(List.of(
                ProductSupplier.builder().supplier(Supplier.builder().id(2L).build())
                        .sourcePrice(new BigDecimal("170000.00")).build()));
    }

    private static SimilarProduct sp(String id, double score) {
        return new SimilarProduct(id, "Ring " + id, score);
    }

    private static ScoreBreakdownItem item(String component, String points, String maxPoints) {
        return new ScoreBreakdownItem(component, "nhãn", new BigDecimal("0.5"), new BigDecimal("0.45"),
                points == null ? null : new BigDecimal(points), maxPoints == null ? null : new BigDecimal(maxPoints),
                "Trung bình");
    }

    /** Phần chia điểm hợp lệ của ví dụ C.1: 4,86 + 13,27 + 16,52 = 34,65. */
    private static List<ScoreBreakdownItem> breakdown() {
        return List.of(item("profit", "4.86", "10.0"), item("demand", "13.27", "45.0"),
                item("competition", "16.52", "45.0"));
    }

    private static List<String> sentences(int n) {
        return Stream.iterate(1, i -> i + 1).limit(n).map(i -> "Câu " + i).toList();
    }

    /** Response V2.11 có phần giải thích, overallScore 34,65 khớp breakdown(). */
    private static AiResearchResponse explained(List<ScoreBreakdownItem> breakdown, List<String> explanations) {
        return explained("34.65", breakdown, explanations);
    }

    private static AiResearchResponse explained(String overall, List<ScoreBreakdownItem> breakdown,
                                                List<String> explanations) {
        return new AiResearchResponse(PRODUCT_ID, new BigDecimal("36.72"), List.of(sp("A", 0.5)),
                new BigDecimal(overall), breakdown, explanations);
    }

    private void aiReturns(AiResearchResponse response) {
        when(client.post(eq(AiEndpoint.RESEARCH_SCORE), any(), eq(AiResearchResponse.class))).thenReturn(response);
    }

    private ProductAnalysis stored(String overall) {
        ProductAnalysis a = ProductAnalysis.builder().product(product)
                .competitivenessScore(new BigDecimal("46.20")).overallScore(new BigDecimal(overall))
                .similarProducts("[]").build();
        when(analysisRepository.findByProductId(PRODUCT_ID)).thenReturn(Optional.of(a));
        return a;
    }

    @Test
    void analyze_success_roundsHalfUp_upserts_andComputesRank() {
        aiReturns(new AiResearchResponse(PRODUCT_ID, new BigDecimal("46.199999999999996"),
                List.of(sp("2609160737371634000", 0.87)), new BigDecimal("78.405")));
        stored("78.41");
        when(analysisRepository.countByProductUserIdAndOverallScoreGreaterThan(USER_ID, new BigDecimal("78.41")))
                .thenReturn(2L);

        ProductAnalysisResponse result = service.analyze(USER_ID, PRODUCT_ID);

        ArgumentCaptor<AiResearchRequest> req = ArgumentCaptor.forClass(AiResearchRequest.class);
        verify(client).post(eq(AiEndpoint.RESEARCH_SCORE), req.capture(), eq(AiResearchResponse.class));
        assertThat(req.getValue().cost()).isEqualByComparingTo("180000");
        assertThat(req.getValue().referenceId()).isNull();
        assertThat(req.getValue().sources())
                .containsExactly(new AiResearchRequest.Source(2L, new BigDecimal("170000.00")));

        ArgumentCaptor<String> json = ArgumentCaptor.forClass(String.class);
        verify(analysisRepository).upsert(eq(PRODUCT_ID), eq(new BigDecimal("46.20")), json.capture(),
                eq(new BigDecimal("78.41")), any(), isNull(), isNull());
        assertThat(json.getValue()).contains("\"referenceId\":\"2609160737371634000\"")
                .doesNotContain("nameVi");

        assertThat(result.rank()).isEqualTo(3);
        verify(logger).record(eq(USER_ID), eq(AiFeature.PRODUCT_RESEARCH), eq(true), isNull(), anyInt());
    }

    /** V2.5 (C.1): sản phẩm tạo từ kho gửi kèm pid để AI loại chính nó khỏi tập so sánh. */
    @Test
    void analyze_catalogProduct_sendsReferenceId() {
        product.setReferenceId("2609160737371634001");
        aiReturns(new AiResearchResponse(PRODUCT_ID, BigDecimal.TEN, List.of(), BigDecimal.TEN));
        stored("10.00");

        service.analyze(USER_ID, PRODUCT_ID);

        ArgumentCaptor<AiResearchRequest> req = ArgumentCaptor.forClass(AiResearchRequest.class);
        verify(client).post(eq(AiEndpoint.RESEARCH_SCORE), req.capture(), eq(AiResearchResponse.class));
        assertThat(req.getValue().referenceId()).isEqualTo("2609160737371634001");
    }

    @Test
    void analyze_noSourcesAndNullCost_sendsEmptySources() {
        product.setCost(null);
        when(productSupplierRepository.findByProductIdOrderByCreatedAtDescIdDesc(PRODUCT_ID)).thenReturn(List.of());
        aiReturns(new AiResearchResponse(PRODUCT_ID, BigDecimal.ZERO, List.of(), new BigDecimal("100")));
        stored("100.00");

        service.analyze(USER_ID, PRODUCT_ID);

        ArgumentCaptor<AiResearchRequest> req = ArgumentCaptor.forClass(AiResearchRequest.class);
        verify(client).post(eq(AiEndpoint.RESEARCH_SCORE), req.capture(), eq(AiResearchResponse.class));
        assertThat(req.getValue().cost()).isNull();
        assertThat(req.getValue().sources()).isEmpty();
    }

    /** V2.5 dòng 12: sản phẩm cấm → xóa kết quả cũ, không lưu mới, log PRODUCT_PROHIBITED, ném tiếp 422. */
    @Test
    void analyze_productProhibited_deletesOldResult_logs_andRethrows422() {
        when(client.post(eq(AiEndpoint.RESEARCH_SCORE), any(), eq(AiResearchResponse.class)))
                .thenThrow(AiServiceException.productProhibited("Sản phẩm thuộc nhóm cấm đăng bán", null));
        when(analysisRepository.deleteByProductId(PRODUCT_ID)).thenReturn(1);

        assertThatThrownBy(() -> service.analyze(USER_ID, PRODUCT_ID))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PRODUCT_PROHIBITED);
                    assertThat(ex.getMessage()).isEqualTo("Sản phẩm thuộc nhóm cấm đăng bán");
                });
        verify(analysisRepository).deleteByProductId(PRODUCT_ID);
        verify(analysisRepository, never()).upsert(any(), any(), anyString(), any(), any(), any(), any());
        verify(logger).record(eq(USER_ID), eq(AiFeature.PRODUCT_RESEARCH), eq(false), eq("PRODUCT_PROHIBITED"), anyInt());
    }

    /** Lỗi AI khác (502/503) vẫn giữ nguyên kết quả cũ như trước V2.5. */
    @Test
    void analyze_otherAiError_keepsOldResult() {
        when(client.post(eq(AiEndpoint.RESEARCH_SCORE), any(), eq(AiResearchResponse.class)))
                .thenThrow(AiServiceException.unavailable(null));

        assertThatThrownBy(() -> service.analyze(USER_ID, PRODUCT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE);
        verify(analysisRepository, never()).deleteByProductId(any());
    }

    /** Sau khi bị xóa, #18 trả 404 như sản phẩm chưa phân tích. */
    @Test
    void getAnalysis_afterProhibitedDeletion_404() {
        when(analysisRepository.findByProductId(PRODUCT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getAnalysis(USER_ID, PRODUCT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    @Test
    void analyze_notOwned_404_withoutCallingAi() {
        assertThatThrownBy(() -> service.analyze(99L, PRODUCT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verifyNoInteractions(client, logger);
    }

    static Stream<Arguments> invalidResponses() {
        BigDecimal ok = new BigDecimal("50");
        List<SimilarProduct> one = List.of(sp("A", 0.5));
        return Stream.of(
                Arguments.of("productId khác", new AiResearchResponse(16L, ok, one, ok)),
                Arguments.of("overallScore null", new AiResearchResponse(PRODUCT_ID, ok, one, null)),
                Arguments.of("overallScore > 100", new AiResearchResponse(PRODUCT_ID, ok, one, new BigDecimal("100.001"))),
                Arguments.of("competitivenessScore âm", new AiResearchResponse(PRODUCT_ID, new BigDecimal("-0.01"), one, ok)),
                Arguments.of("similarProducts null", new AiResearchResponse(PRODUCT_ID, ok, null, ok)),
                Arguments.of("11 phần tử", new AiResearchResponse(PRODUCT_ID, ok,
                        Stream.iterate(0, i -> i + 1).limit(11).map(i -> sp("R" + i, 0.5)).toList(), ok)),
                Arguments.of("referenceId trùng", new AiResearchResponse(PRODUCT_ID, ok, List.of(sp("A", 0.5), sp("A", 0.4)), ok)),
                Arguments.of("name rỗng", new AiResearchResponse(PRODUCT_ID, ok, List.of(new SimilarProduct("A", " ", 0.5)), ok)),
                Arguments.of("similarityScore > 1", new AiResearchResponse(PRODUCT_ID, ok, List.of(sp("A", 1.5)), ok)),
                Arguments.of("similarityScore null", new AiResearchResponse(PRODUCT_ID, ok, List.of(new SimilarProduct("A", "x", null)), ok)),
                Arguments.of("phần tử null", new AiResearchResponse(PRODUCT_ID, ok, Collections.singletonList(null), ok)),
                // V2.11 dòng 2: phần giải thích điểm
                Arguments.of("chỉ có scoreBreakdown", explained(breakdown(), null)),
                Arguments.of("chỉ có explanations", explained(null, sentences(5))),
                Arguments.of("scoreBreakdown 2 phần tử", explained(breakdown().subList(0, 2), sentences(5))),
                Arguments.of("scoreBreakdown rỗng", explained(List.of(), sentences(5))),
                Arguments.of("scoreBreakdown sai thứ tự", explained(List.of(item("demand", "13.27", "45.0"),
                        item("profit", "4.86", "10.0"), item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("component lạ", explained(List.of(item("profit", "4.86", "10.0"),
                        item("popularity", "13.27", "45.0"), item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("phần tử scoreBreakdown null", explained(Arrays.asList(item("profit", "4.86", "10.0"),
                        null, item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("maxPoints null", explained(List.of(item("profit", "4.86", null),
                        item("demand", "13.27", "45.0"), item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("points null", explained(List.of(item("profit", null, "10.0"),
                        item("demand", "13.27", "45.0"), item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("points âm", explained("29.78", List.of(item("profit", "-0.01", "10.0"),
                        item("demand", "13.27", "45.0"), item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("points > maxPoints", explained("40.79", List.of(item("profit", "11.00", "10.0"),
                        item("demand", "13.27", "45.0"), item("competition", "16.52", "45.0")), sentences(5))),
                Arguments.of("tổng points lệch 0,06", explained("34.71", breakdown(), sentences(5))),
                Arguments.of("explanations 3 câu", explained(breakdown(), sentences(3))),
                Arguments.of("explanations 7 câu", explained(breakdown(), sentences(7))),
                Arguments.of("explanations có câu rỗng", explained(breakdown(), List.of("Câu 1", "  ", "Câu 3", "Câu 4"))),
                Arguments.of("explanations có câu null", explained(breakdown(),
                        Arrays.asList("Câu 1", null, "Câu 3", "Câu 4")))
        );
    }

    @ParameterizedTest(name = "{0} → 502 AI_INVALID_RESPONSE, không lưu")
    @MethodSource("invalidResponses")
    void analyze_invalidResponse_502_notSaved(String caseName, AiResearchResponse response) {
        aiReturns(response);

        assertThatThrownBy(() -> service.analyze(USER_ID, PRODUCT_ID))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.AI_SERVICE_ERROR);
                    assertThat(ex.getLogCode()).isEqualTo("AI_INVALID_RESPONSE");
                });
        verify(analysisRepository, never()).upsert(any(), any(), anyString(), any(), any(), any(), any());
        verify(logger).record(eq(USER_ID), eq(AiFeature.PRODUCT_RESEARCH), eq(false),
                eq("AI_INVALID_RESPONSE"), anyInt());
    }

    @Test
    void analyze_boundaryScores_0_and_100_areValid() {
        ResearchService.validateResponse(PRODUCT_ID, new AiResearchResponse(PRODUCT_ID, BigDecimal.ZERO,
                List.of(sp("A", 0.0), sp("B", 1.0)), new BigDecimal("100.000")));
    }

    @Test
    void analyze_aiUnavailable_503_keepsOldResult() {
        when(client.post(eq(AiEndpoint.RESEARCH_SCORE), any(), eq(AiResearchResponse.class)))
                .thenThrow(AiServiceException.unavailable(null));

        assertThatThrownBy(() -> service.analyze(USER_ID, PRODUCT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.AI_SERVICE_UNAVAILABLE);
        verify(analysisRepository, never()).upsert(any(), any(), anyString(), any(), any(), any(), any());
    }

    /** V2.11 dòng 2: đủ hai trường → lưu nguyên JSON vào 2 cột, #17 trả lại đúng giá trị đã lưu. */
    @Test
    void analyze_withExplanation_savesBothColumns_andReturnsThem() {
        aiReturns(explained(breakdown(), sentences(5)));
        ProductAnalysis a = stored("34.65");

        ArgumentCaptor<String> breakdownJson = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> explanationsJson = ArgumentCaptor.forClass(String.class);
        when(analysisRepository.upsert(eq(PRODUCT_ID), any(), anyString(), any(), any(),
                breakdownJson.capture(), explanationsJson.capture())).thenAnswer(inv -> {
                    a.setScoreBreakdown(inv.getArgument(5));
                    a.setExplanations(inv.getArgument(6));
                    return 1;
                });

        ProductAnalysisResponse result = service.analyze(USER_ID, PRODUCT_ID);

        assertThat(breakdownJson.getValue())
                .startsWith("[{\"component\":\"profit\"")
                .contains("\"points\":4.86", "\"maxPoints\":10.0", "\"component\":\"competition\"");
        assertThat(explanationsJson.getValue()).isEqualTo("[\"Câu 1\",\"Câu 2\",\"Câu 3\",\"Câu 4\",\"Câu 5\"]");
        assertThat(result.scoreBreakdown()).isEqualTo(breakdownJson.getValue());
        assertThat(result.explanations()).isEqualTo(explanationsJson.getValue());
    }

    /**
     * V2.11 dòng 2: lần chấm mới không có phần giải thích → truyền NULL cho cả hai cột dù dòng cũ đã có giá trị
     * (câu UPSERT gán thẳng new.score_breakdown nên NULL ghi đè giá trị cũ).
     */
    @Test
    void analyze_withoutExplanation_writesNull_evenWhenOldRowHadIt() {
        ProductAnalysis old = stored("34.65");
        old.setScoreBreakdown("[{\"component\":\"profit\"}]");
        old.setExplanations("[\"Câu cũ\"]");
        aiReturns(new AiResearchResponse(PRODUCT_ID, new BigDecimal("36.72"), List.of(sp("A", 0.5)),
                new BigDecimal("34.65")));

        service.analyze(USER_ID, PRODUCT_ID);

        verify(analysisRepository).upsert(eq(PRODUCT_ID), any(), anyString(), any(), any(), isNull(), isNull());
    }

    /** Biên hợp lệ: tổng lệch đúng 0,05; points = 0 và = maxPoints; 4 và 6 câu. */
    @Test
    void validate_explanationBoundaries_areValid() {
        ResearchService.validateResponse(PRODUCT_ID, explained("34.70", breakdown(), sentences(4)));
        ResearchService.validateResponse(PRODUCT_ID, explained("34.60", breakdown(), sentences(6)));
        ResearchService.validateResponse(PRODUCT_ID, explained("55.00", List.of(item("profit", "10.0", "10.0"),
                item("demand", "0", "45.0"), item("competition", "45.00", "45.0")), sentences(5)));
    }

    /** V2.11 dòng 6: nameVi không kiểm; rỗng, số hay object đều lưu nguyên (chỉ log WARN). */
    @Test
    void analyze_oddNameVi_isStoredAsIs() {
        aiReturns(new AiResearchResponse(PRODUCT_ID, new BigDecimal("36.72"), List.of(
                new SimilarProduct("A", "Ring A", "", 0.9),
                new SimilarProduct("B", "Ring B", 5, 0.8),
                new SimilarProduct("C", "Ring C", Map.of("vi", "Nhẫn"), 0.7),
                new SimilarProduct("D", "Ring D", "Nhẫn bạc", 0.6)), new BigDecimal("34.65")));
        stored("34.65");

        service.analyze(USER_ID, PRODUCT_ID);

        ArgumentCaptor<String> json = ArgumentCaptor.forClass(String.class);
        verify(analysisRepository).upsert(eq(PRODUCT_ID), any(), json.capture(), any(), any(), isNull(), isNull());
        assertThat(json.getValue()).contains("\"nameVi\":\"\"", "\"nameVi\":5", "\"nameVi\":{\"vi\":\"Nhẫn\"}",
                "\"nameVi\":\"Nhẫn bạc\"");
    }

    /**
     * Đọc JSON của AI Service: record có thêm constructor phụ vẫn đọc bằng constructor đầy đủ; nameVi object đọc được
     * (không 502); thiếu khóa giải thích và khóa null đều thành null.
     */
    @Test
    void aiJson_deserializes_withOptionalFields() {
        JsonMapper mapper = JsonMapper.builder().build();
        AiResearchResponse full = mapper.readValue("""
                {"productId":15,"competitivenessScore":36.72,"overallScore":34.65,
                 "similarProducts":[{"referenceId":"A","name":"Ring","nameVi":{"x":1},"similarityScore":0.5}],
                 "scoreBreakdown":[{"component":"profit","label":"lợi nhuận","score":0.486,"weight":0.1,
                   "points":4.86,"maxPoints":10.0,"level":"Trung bình"}],
                 "explanations":["Câu 1"]}""", AiResearchResponse.class);
        assertThat(full.similarProducts().get(0).nameVi()).isEqualTo(Map.of("x", 1));
        assertThat(full.scoreBreakdown().get(0).points()).isEqualByComparingTo("4.86");
        assertThat(full.explanations()).containsExactly("Câu 1");

        AiResearchResponse old = mapper.readValue("""
                {"productId":15,"competitivenessScore":36.72,"overallScore":34.65,"explanations":null,
                 "similarProducts":[{"referenceId":"A","name":"Ring","similarityScore":0.5}]}""",
                AiResearchResponse.class);
        assertThat(old.scoreBreakdown()).isNull();
        assertThat(old.explanations()).isNull();
        assertThat(old.similarProducts().get(0).nameVi()).isNull();
    }

    /**
     * JSON #17, #18: scoreBreakdown, explanations luôn có mặt (null khi cột NULL); nameVi kiểu lạ đã lưu trả nguyên,
     * không lỗi serialize.
     */
    @Test
    void responseJson_alwaysHasExplanationKeys_andKeepsOddNameVi() {
        JsonMapper mapper = JsonMapper.builder().build();
        ProductAnalysis a = ProductAnalysis.builder().product(product)
                .competitivenessScore(new BigDecimal("36.72")).overallScore(new BigDecimal("34.65"))
                .similarProducts("[{\"referenceId\":\"A\",\"name\":\"Ring A\",\"nameVi\":5,\"similarityScore\":0.9},"
                        + "{\"referenceId\":\"B\",\"name\":\"Ring B\",\"nameVi\":{\"vi\":\"Nhẫn\"},\"similarityScore\":0.8}]")
                .analyzedAt(LocalDateTime.of(2026, 12, 2, 21, 30)).build();

        String withoutExplanation = mapper.writeValueAsString(ProductAnalysisResponse.from(a, 1));
        assertThat(withoutExplanation)
                .contains("\"scoreBreakdown\":null", "\"explanations\":null")
                .contains("\"nameVi\":5", "\"nameVi\":{\"vi\":\"Nhẫn\"}");

        a.setScoreBreakdown("[{\"component\":\"profit\",\"points\":4.86}]");
        a.setExplanations("[\"Câu 1\"]");
        String withExplanation = mapper.writeValueAsString(ProductAnalysisResponse.from(a, 1));
        assertThat(withExplanation)
                .contains("\"scoreBreakdown\":[{\"component\":\"profit\",\"points\":4.86}]", "\"explanations\":[\"Câu 1\"]");
    }

    @Test
    void getAnalysis_ok_tiedScoresShareRank() {
        stored("80.00");
        when(analysisRepository.countByProductUserIdAndOverallScoreGreaterThan(USER_ID, new BigDecimal("80.00")))
                .thenReturn(0L);

        assertThat(service.getAnalysis(USER_ID, PRODUCT_ID).rank()).isEqualTo(1);
    }

    @Test
    void getAnalysis_notAnalyzed_404() {
        when(analysisRepository.findByProductId(PRODUCT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getAnalysis(USER_ID, PRODUCT_ID))
                .isInstanceOfSatisfying(com.dropshipassistant.backend.exception.BusinessException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND);
                    assertThat(ex.getMessage()).isEqualTo("Sản phẩm chưa được phân tích");
                });
    }

    @Test
    void getAnalysis_notOwned_404() {
        assertThatThrownBy(() -> service.getAnalysis(99L, PRODUCT_ID))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verify(analysisRepository, never()).findByProductId(any());
    }
}
