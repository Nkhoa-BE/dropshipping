package com.dropshipassistant.backend.client;

import com.github.tomakehurst.wiremock.WireMockServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.time.Duration;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử AiServiceClient bằng WireMock: máy chủ HTTP thật chạy cục bộ, nên giả lập được
 * độ trễ (timeout) và mất kết nối — hai trường hợp 503 mà MockRestServiceServer không làm được.
 */
class AiServiceClientTest {

    private static final String API_KEY = "test-key";

    private WireMockServer wireMock;
    private AiServiceClient client;

    record Echo(String status) { }

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(options().dynamicPort());
        wireMock.start();
        client = new AiServiceClient(RestClient.builder(), wireMock.baseUrl(), API_KEY,
                Duration.ofSeconds(2), Duration.ofSeconds(1), Duration.ofSeconds(1), Duration.ofSeconds(1), Duration.ofSeconds(1),
                Duration.ofSeconds(1));
    }

    @AfterEach
    void tearDown() {
        if (wireMock.isRunning()) {
            wireMock.stop();
        }
    }

    @Test
    void success_sendsApiKeyAndReturnsBody() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check"))
                .willReturn(aResponse().withStatus(200)
                        .withHeader("Content-Type", "application/json")
                        .withBody("{\"status\":\"SAFE\"}")));

        Echo result = client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("in"), Echo.class);

        assertThat(result.status()).isEqualTo("SAFE");
        wireMock.verify(postRequestedFor(urlEqualTo("/compliance/check"))
                .withHeader(AiServiceClient.API_KEY_HEADER, equalTo(API_KEY))
                .withRequestBody(equalToJson("{\"status\":\"in\"}")));
    }

    @Test
    void status401_mapsToAiUnauthorized_502() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check")).willReturn(aResponse().withStatus(401)));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_UNAUTHORIZED");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }

    @Test
    void status500_mapsToAiServiceError_502() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check")).willReturn(aResponse().withStatus(500)));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }

    @Test
    void status503_mapsToUnavailable_503() {
        // AI Service trả 503 khi Gemini không phản hồi (Contract A.3, V2.4 dòng 13)
        wireMock.stubFor(post(urlEqualTo("/content/generate")).willReturn(aResponse().withStatus(503)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"LLM_UNAVAILABLE\", \"message\": \"Gemini không phản hồi\"}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.CONTENT_GENERATE, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503);
                });
    }

    @Test
    void status422_mapsToAiServiceError_502() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check")).willReturn(aResponse().withStatus(422)));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR"));
    }

    @Test
    void invalidJson_mapsToAiInvalidResponse_502() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check"))
                .willReturn(aResponse().withStatus(200)
                        .withHeader("Content-Type", "application/json")
                        .withBody("không phải JSON")));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_INVALID_RESPONSE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }

    @Test
    void slowResponse_overTimeout_mapsToUnavailable_503() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check"))
                .willReturn(aResponse().withStatus(200)
                        .withHeader("Content-Type", "application/json")
                        .withBody("{\"status\":\"SAFE\"}")
                        .withFixedDelay(2500)));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503);
                });
    }

    @Test
    void serviceDown_mapsToUnavailable_503() {
        wireMock.stop();

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE"));
    }

    // ===== V2.5 dòng 10: 422 PRODUCT_PROHIBITED =====

    private static final String PROHIBITED_BODY = "{\"error\": \"PRODUCT_PROHIBITED\", "
            + "\"message\": \"Sản phẩm thuộc nhóm cấm đăng bán (ruleCode BANNED-DRUG-KEYWORD): cụm \\\"ma túy\\\" trong name.\", "
            + "\"ruleCode\": \"BANNED-DRUG-KEYWORD\"}";

    @Test
    void content422ProductProhibited_maps422_withAiMessage() {
        wireMock.stubFor(post(urlEqualTo("/content/generate")).willReturn(aResponse().withStatus(422)
                .withHeader("Content-Type", "application/json").withBody(PROHIBITED_BODY)));

        assertThatThrownBy(() -> client.post(AiEndpoint.CONTENT_GENERATE, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("PRODUCT_PROHIBITED");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(422);
                    assertThat(ex.getMessage()).isEqualTo(
                            "Sản phẩm thuộc nhóm cấm đăng bán (ruleCode BANNED-DRUG-KEYWORD): cụm \"ma túy\" trong name.");
                });
    }

    @Test
    void content422OtherError_staysAiServiceError_502() {
        wireMock.stubFor(post(urlEqualTo("/content/generate")).willReturn(aResponse().withStatus(422)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"INVALID_INPUT\", \"message\": \"thiếu name\"}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.CONTENT_GENERATE, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }

    /** V2.5 dòng 12: /research/score dùng chung bộ luật cấm → cũng 422 PRODUCT_PROHIBITED. */
    @Test
    void research422ProductProhibited_maps422() {
        wireMock.stubFor(post(urlEqualTo("/research/score")).willReturn(aResponse().withStatus(422)
                .withHeader("Content-Type", "application/json").withBody(PROHIBITED_BODY)));

        assertThatThrownBy(() -> client.post(AiEndpoint.RESEARCH_SCORE, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("PRODUCT_PROHIBITED");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(422);
                });
    }

    /** /compliance/check không nằm trong phạm vi: 422 kể cả PRODUCT_PROHIBITED vẫn là lỗi hợp đồng (502). */
    @Test
    void compliance422ProductProhibited_staysAiServiceError_502() {
        wireMock.stubFor(post(urlEqualTo("/compliance/check")).willReturn(aResponse().withStatus(422)
                .withHeader("Content-Type", "application/json").withBody(PROHIBITED_BODY)));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR"));
    }

    // ===== V2.13 C.4: POST /compliance/suggest =====

    /** Thời gian chờ riêng (60 giây khi vận hành): chậm hơn thời gian chờ của /check nhưng vẫn trong thời gian chờ của /suggest. */
    @Test
    void suggest_usesOwnTimeout_separateFromCheck() {
        AiServiceClient slowSuggest = new AiServiceClient(RestClient.builder(), wireMock.baseUrl(), API_KEY,
                Duration.ofSeconds(2), Duration.ofSeconds(1), Duration.ofSeconds(1), Duration.ofSeconds(1), Duration.ofSeconds(4),
                Duration.ofSeconds(1));
        wireMock.stubFor(post(urlEqualTo("/compliance/suggest")).willReturn(aResponse().withStatus(200)
                .withHeader("Content-Type", "application/json").withBody("{\"status\":\"SAFE\"}").withFixedDelay(1500)));
        wireMock.stubFor(post(urlEqualTo("/compliance/check")).willReturn(aResponse().withStatus(200)
                .withHeader("Content-Type", "application/json").withBody("{\"status\":\"SAFE\"}").withFixedDelay(1500)));

        assertThat(slowSuggest.post(AiEndpoint.COMPLIANCE_SUGGEST, new Echo("x"), Echo.class).status()).isEqualTo("SAFE");
        wireMock.verify(postRequestedFor(urlEqualTo("/compliance/suggest")).withHeader("X-Internal-Api-Key", equalTo(API_KEY)));
        assertThatThrownBy(() -> slowSuggest.post(AiEndpoint.COMPLIANCE_CHECK, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE"));
    }

    @Test
    void suggest_overTimeout_503() {
        wireMock.stubFor(post(urlEqualTo("/compliance/suggest")).willReturn(aResponse().withStatus(200)
                .withHeader("Content-Type", "application/json").withBody("{\"status\":\"SAFE\"}").withFixedDelay(2500)));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_SUGGEST, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503);
                });
    }

    @Test
    void suggest_llmUnavailable503_maps503() {
        wireMock.stubFor(post(urlEqualTo("/compliance/suggest")).willReturn(aResponse().withStatus(503)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"LLM_UNAVAILABLE\", \"message\": \"không tạo được câu sửa\", \"ruleCode\": null}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_SUGGEST, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503);
                });
    }

    /** 422 INVALID_INPUT (quy tắc không hợp lệ) là lỗi phía hệ thống, giống #25 → 502, không trả 422 cho người dùng. */
    @Test
    void suggest422_staysAiServiceError_502() {
        wireMock.stubFor(post(urlEqualTo("/compliance/suggest")).willReturn(aResponse().withStatus(422)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"INVALID_INPUT\", \"message\": \"regex sai\", \"ruleCode\": \"X\"}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.COMPLIANCE_SUGGEST, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }

    @Test
    void prohibitedMessage_rejectsBlankOrBrokenBody_andTruncatesLongMessage() {
        assertThat(AiServiceClient.prohibitedMessage(null)).isNull();
        assertThat(AiServiceClient.prohibitedMessage("không phải JSON")).isNull();
        assertThat(AiServiceClient.prohibitedMessage("{\"error\":\"PRODUCT_PROHIBITED\",\"message\":\" \"}")).isNull();
        String longBody = "{\"error\":\"PRODUCT_PROHIBITED\",\"message\":\"" + "a".repeat(800) + "\"}";
        assertThat(AiServiceClient.prohibitedMessage(longBody)).hasSize(AiServiceClient.MAX_PROHIBITED_MESSAGE);
    }

    // ===== V2.15 C.5: POST /chat =====

    /** Thời gian chờ riêng (60 giây khi vận hành): chậm hơn thời gian chờ của /compliance/check nhưng trong thời gian chờ của /chat. */
    @Test
    void chat_usesOwnTimeout_separateFromOthers() {
        AiServiceClient slowChat = new AiServiceClient(RestClient.builder(), wireMock.baseUrl(), API_KEY,
                Duration.ofSeconds(2), Duration.ofSeconds(1), Duration.ofSeconds(1), Duration.ofSeconds(1), Duration.ofSeconds(1),
                Duration.ofSeconds(4));
        wireMock.stubFor(post(urlEqualTo("/chat")).willReturn(aResponse().withStatus(200)
                .withHeader("Content-Type", "application/json").withBody("{\"status\":\"OK\"}").withFixedDelay(1500)));

        assertThat(slowChat.post(AiEndpoint.CHAT, new Echo("x"), Echo.class).status()).isEqualTo("OK");
        wireMock.verify(postRequestedFor(urlEqualTo("/chat")).withHeader("X-Internal-Api-Key", equalTo(API_KEY)));
    }

    @Test
    void chat_overTimeout_503() {
        wireMock.stubFor(post(urlEqualTo("/chat")).willReturn(aResponse().withStatus(200)
                .withHeader("Content-Type", "application/json").withBody("{\"status\":\"OK\"}").withFixedDelay(2500)));

        assertThatThrownBy(() -> client.post(AiEndpoint.CHAT, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503);
                });
    }

    /** 422 INVALID_INPUT của /chat là dữ liệu Backend gửi sai → 502, không phải lỗi người dùng. */
    @Test
    void chat_invalidInput422_maps502() {
        wireMock.stubFor(post(urlEqualTo("/chat")).willReturn(aResponse().withStatus(422)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"INVALID_INPUT\", \"message\": \"dashboard dài hơn 6000 ký tự\", \"ruleCode\": null}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.CHAT, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_ERROR");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }

    /** CHAT_UNAVAILABLE (chatbot không nạp được) và LLM_UNAVAILABLE đều là 503. */
    @Test
    void chat_chatUnavailable503_maps503() {
        wireMock.stubFor(post(urlEqualTo("/chat")).willReturn(aResponse().withStatus(503)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"CHAT_UNAVAILABLE\", \"message\": \"chatbot không khởi động được\", \"ruleCode\": null}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.CHAT, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_SERVICE_UNAVAILABLE");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503);
                });
    }

    @Test
    void chat_unauthorized401_maps502_AI_UNAUTHORIZED() {
        wireMock.stubFor(post(urlEqualTo("/chat")).willReturn(aResponse().withStatus(401)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"error\": \"UNAUTHORIZED\", \"message\": \"sai khóa\", \"ruleCode\": null}")));

        assertThatThrownBy(() -> client.post(AiEndpoint.CHAT, new Echo("x"), Echo.class))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getLogCode()).isEqualTo("AI_UNAUTHORIZED");
                    assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502);
                });
    }
}
