package com.dropshipassistant.backend.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.EnumMap;
import java.util.Map;

/**
 * Gọi Internal API của AI Service (Contract V2.4, mục B).
 * - Gửi header X-Internal-Api-Key ở mọi request.
 * - Mỗi endpoint có thời gian chờ đọc riêng; thời gian chờ kết nối dùng chung.
 * - Mọi lỗi được đổi thành AiServiceException (401 → AI_UNAUTHORIZED, lỗi khác → 502, mất kết nối/timeout → 503).
 * Lớp này chỉ lo vận chuyển; kiểm tra nội dung phản hồi (ví dụ điểm 0–100) do service từng chức năng làm.
 */
@Component
public class AiServiceClient {

    static final String API_KEY_HEADER = "X-Internal-Api-Key";
    static final String PRODUCT_PROHIBITED = "PRODUCT_PROHIBITED";
    /** Giới hạn độ dài message lấy từ AI Service trước khi trả cho người dùng. */
    static final int MAX_PROHIBITED_MESSAGE = 500;
    /** Chỉ dùng để đọc body lỗi; dùng instance riêng để không đổi constructor (giữ nguyên các test hiện có). */
    private static final JsonMapper ERROR_READER = JsonMapper.builder().build();

    private final Map<AiEndpoint, RestClient> clients = new EnumMap<>(AiEndpoint.class);

    public AiServiceClient(RestClient.Builder builder,
                           @Value("${ai-service.base-url}") String baseUrl,
                           @Value("${ai-service.api-key}") String apiKey,
                           @Value("${ai-service.connect-timeout}") Duration connectTimeout,
                           @Value("${ai-service.timeout.research}") Duration researchTimeout,
                           @Value("${ai-service.timeout.content}") Duration contentTimeout,
                           @Value("${ai-service.timeout.compliance}") Duration complianceTimeout,
                           @Value("${ai-service.timeout.compliance-suggest}") Duration complianceSuggestTimeout,
                           @Value("${ai-service.timeout.chat}") Duration chatTimeout) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Chưa cấu hình AI_SERVICE_API_KEY cho ai-service.api-key");
        }
        // Ép HTTP/1.1: HttpClient của JDK mặc định thử nâng cấp lên HTTP/2 (h2c), trong khi
        // uvicorn của AI Service chỉ hỗ trợ HTTP/1.1; nâng cấp thất bại sẽ làm request bị hủy.
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(connectTimeout)
                .build();

        clients.put(AiEndpoint.RESEARCH_SCORE, build(builder, httpClient, baseUrl, apiKey, researchTimeout));
        clients.put(AiEndpoint.CONTENT_GENERATE, build(builder, httpClient, baseUrl, apiKey, contentTimeout));
        clients.put(AiEndpoint.COMPLIANCE_CHECK, build(builder, httpClient, baseUrl, apiKey, complianceTimeout));
        clients.put(AiEndpoint.COMPLIANCE_SUGGEST, build(builder, httpClient, baseUrl, apiKey, complianceSuggestTimeout));
        clients.put(AiEndpoint.CHAT, build(builder, httpClient, baseUrl, apiKey, chatTimeout));
    }

    private static RestClient build(RestClient.Builder builder, HttpClient httpClient,
                                    String baseUrl, String apiKey, Duration readTimeout) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(readTimeout);
        return builder.clone()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .defaultHeader(API_KEY_HEADER, apiKey)
                .build();
    }

    /**
     * Gửi POST JSON tới endpoint và đọc phản hồi thành kiểu responseType.
     *
     * @throws AiServiceException khi AI Service lỗi, sai hợp đồng, không kết nối được hoặc quá thời gian chờ
     */
    public <T> T post(AiEndpoint endpoint, Object requestBody, Class<T> responseType) {
        try {
            T body = clients.get(endpoint).post()
                    .uri(endpoint.path())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(responseType);
            if (body == null) {
                throw AiServiceException.invalidResponse(null);
            }
            return body;
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 401) {
                throw AiServiceException.unauthorized(ex);
            }
            if (ex.getStatusCode().value() == 422
                    && (endpoint == AiEndpoint.CONTENT_GENERATE || endpoint == AiEndpoint.RESEARCH_SCORE)) {
                String message = prohibitedMessage(ex.getResponseBodyAsString());
                if (message != null) {
                    throw AiServiceException.productProhibited(message, ex);
                }
                // 422 khác (ví dụ INVALID_INPUT) là lỗi hợp đồng giữa Backend và AI Service → vẫn 502 bên dưới
            }
            if (ex.getStatusCode().value() == 503) {
                // AI Service báo nhà cung cấp mô hình (Gemini) không phản hồi: lỗi tạm thời, cùng nhóm với
                // không kết nối được, nên trả 503 để người dùng biết có thể thử lại (Contract A.3, V2.4 dòng 13)
                throw AiServiceException.unavailable(ex);
            }
            throw AiServiceException.error(ex);
        } catch (ResourceAccessException ex) {
            throw AiServiceException.unavailable(ex);
        } catch (RestClientException ex) {
            // Phản hồi 200 nhưng không đọc được thành responseType (JSON sai hợp đồng)
            throw AiServiceException.invalidResponse(ex);
        }
    }

    /**
     * Trả message nếu body đúng dạng { "error": "PRODUCT_PROHIBITED", "message": "..." }; ngược lại null.
     * Áp cho /content/generate (C.2) và /research/score (C.1, V2.5 dòng 12): AI Service dùng chung một bộ luật cấm
     * cho cả hai. /compliance/check có trả 422 thì vẫn là lỗi hợp đồng (502).
     * Không trả ruleCode ra ngoài: message đã nêu luật, giao diện chỉ hiện message.
     */
    static String prohibitedMessage(String body) {
        if (body == null || body.isBlank()) {
            return null;
        }
        try {
            AiErrorBody error = ERROR_READER.readValue(body, AiErrorBody.class);
            if (error == null || !PRODUCT_PROHIBITED.equals(error.error())) {
                return null;
            }
            String message = error.message();
            if (message == null || message.isBlank()) {
                return null;
            }
            message = message.trim();
            return message.length() > MAX_PROHIBITED_MESSAGE ? message.substring(0, MAX_PROHIBITED_MESSAGE) : message;
        } catch (JacksonException ex) {
            return null;
        }
    }

    /** Body lỗi của AI Service (Contract mục B): { error, message, ruleCode }; ruleCode không dùng nên bỏ qua. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record AiErrorBody(String error, String message) {
    }
}
