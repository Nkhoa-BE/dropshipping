package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.chat.ChatExchangeResponse;
import com.dropshipassistant.backend.dto.chat.ChatMessageRequest;
import com.dropshipassistant.backend.dto.chat.ChatMessageResponse;
import com.dropshipassistant.backend.dto.chat.SuggestedProductItem;
import com.dropshipassistant.backend.dto.chat.ai.AiChatRequest;
import com.dropshipassistant.backend.dto.dashboard.DashboardSnapshot;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.entity.ChatMessage;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.dropshipassistant.backend.entity.enums.ChatRole;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.ChatMessageRepository;
import com.dropshipassistant.backend.repository.ProductAnalysisRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Chatbot hỏi đáp (Contract V2.15, A.13; Internal C.5).
 * #62 đi đúng 6 bước của A.13: kiểm tra dữ liệu (controller, @Valid) → giới hạn tần suất → kiểm productId →
 * lấy 6 tin gần nhất làm history → gọi C.5 qua AiGateway (ghi ai_usage_logs CHATBOT cả khi lỗi) → kiểm response,
 * rồi lưu tin USER và tin ASSISTANT trong một transaction (saveAll). AI Service lỗi thì không lưu tin nào.
 * Không đặt @Transactional ở #62: lượt gọi AI có thể kéo dài tới 60 giây, không giữ kết nối CSDL trong lúc chờ (như #61).
 */
@Service
@RequiredArgsConstructor
public class ChatService {

    static final int HISTORY_SIZE = 6;
    static final int MAX_ANSWER_CHARS = 5000;
    /** JSON gọn của dashboard; AI Service giới hạn 6000 nhưng đo bằng json.dumps có khoảng trắng (A.13). */
    static final int MAX_DASHBOARD_CHARS = 5000;
    static final int DEFAULT_LIMIT = 50;
    static final int MAX_LIMIT = 100;

    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {
    };
    private static final TypeReference<List<SuggestedProductItem>> SUGGESTED_LIST = new TypeReference<>() {
    };

    private final ChatMessageRepository chatMessageRepository;
    private final ProductRepository productRepository;
    private final ProductAnalysisRepository productAnalysisRepository;
    private final CatalogProductRepository catalogProductRepository;
    private final UserRepository userRepository;
    private final DashboardService dashboardService;
    private final ChatRateLimiter rateLimiter;
    private final AiGateway aiGateway;
    private final JsonMapper jsonMapper;

    // ===== #62 =====
    public ChatExchangeResponse send(Long userId, ChatMessageRequest request) {
        LocalDateTime askedAt = LocalDateTime.now();
        rateLimiter.acquire(userId);

        Product product = null;
        if (request.productId() != null) {
            product = productRepository.findByIdAndUserId(request.productId(), userId)
                    .orElseThrow(() -> BusinessException.notFound("Không tìm thấy sản phẩm"));
        }

        AiChatRequest aiRequest = new AiChatRequest(request.message(), history(userId), toAiProduct(product),
                fitDashboard(dashboardService.chatSnapshot(userId)));
        JsonNode answer = aiGateway.call(userId, AiEndpoint.CHAT, aiRequest, JsonNode.class, ChatService::validateResponse);
        LocalDateTime answeredAt = LocalDateTime.now();

        List<String> sources = new ArrayList<>();
        answer.get("sources").forEach(s -> sources.add(s.stringValue()));
        List<SuggestedProductItem> suggested = withCatalogIds(answer.get("suggestedProducts"));

        ChatMessage userMessage = ChatMessage.builder()
                .user(userRepository.getReferenceById(userId))
                .role(ChatRole.USER)
                .content(request.message())
                .product(product)
                .createdAt(askedAt)
                .build();
        ChatMessage assistantMessage = ChatMessage.builder()
                .user(userRepository.getReferenceById(userId))
                .role(ChatRole.ASSISTANT)
                .content(answer.get("answer").stringValue())
                .product(product)
                .inScope(answer.get("inScope").booleanValue())
                .sources(jsonMapper.writeValueAsString(sources))
                .suggestedProducts(jsonMapper.writeValueAsString(suggested))
                .createdAt(answeredAt)
                .build();
        // saveAll chạy trong một transaction (SimpleJpaRepository): lưu cả hai tin hoặc không tin nào.
        List<ChatMessage> saved = chatMessageRepository.saveAll(List.of(userMessage, assistantMessage));
        return new ChatExchangeResponse(toResponse(saved.get(0)), toResponse(saved.get(1)));
    }

    // ===== #63 =====
    @Transactional(readOnly = true)
    public List<ChatMessageResponse> list(Long userId, String limitParam) {
        int limit = parseLimit(limitParam);
        List<ChatMessage> newestFirst = chatMessageRepository.findByUserIdOrderByIdDesc(userId, Limit.of(limit));
        List<ChatMessageResponse> result = new ArrayList<>(newestFirst.size());
        for (int i = newestFirst.size() - 1; i >= 0; i--) {
            result.add(toResponse(newestFirst.get(i)));
        }
        return result;
    }

    // ===== #64 =====
    @Transactional
    public void clear(Long userId) {
        chatMessageRepository.deleteByUserId(userId);
    }

    // ===== Helpers =====

    /** 6 tin gần nhất trước câu hỏi hiện tại (chưa lưu), cũ trước, role chữ thường, content nguyên văn. */
    private List<AiChatRequest.HistoryItem> history(Long userId) {
        List<ChatMessage> recent = new ArrayList<>(chatMessageRepository.findTop6ByUserIdOrderByIdDesc(userId));
        Collections.reverse(recent);
        return recent.stream()
                .map(m -> new AiChatRequest.HistoryItem(m.getRole().name().toLowerCase(Locale.ROOT), m.getContent()))
                .toList();
    }

    private AiChatRequest.Product toAiProduct(Product product) {
        if (product == null) {
            return null;
        }
        BigDecimal score = productAnalysisRepository.findByProductId(product.getId())
                .map(ProductAnalysis::getOverallScore).orElse(null);
        return new AiChatRequest.Product(product.getId(), product.getName(), product.getCategory(),
                product.getDescription(), product.getPrice(), product.getCost(), product.getReferenceId(), score);
    }

    /**
     * JSON gọn (JsonMapper không pretty print) tối đa MAX_DASHBOARD_CHARS ký tự: bỏ dần phần tử cuối của products,
     * hết products mà vẫn vượt thì bỏ dần phần tử cuối của alerts. from, to, overview luôn giữ.
     */
    DashboardSnapshot fitDashboard(DashboardSnapshot full) {
        int products = full.products().size();
        int alerts = full.alerts().size();
        DashboardSnapshot current = full;
        while (jsonMapper.writeValueAsString(current).length() > MAX_DASHBOARD_CHARS && (products > 0 || alerts > 0)) {
            if (products > 0) {
                products--;
            } else {
                alerts--;
            }
            current = full.limit(products, alerts);
        }
        return current;
    }

    /** Tra catalogId theo referenceId lúc lưu; không có trong Kho → null. */
    private List<SuggestedProductItem> withCatalogIds(JsonNode items) {
        List<String> refs = new ArrayList<>();
        items.forEach(p -> refs.add(p.get("referenceId").stringValue()));
        Map<String, Long> idByRef = refs.isEmpty() ? Map.of()
                : catalogProductRepository.findByReferenceIdIn(refs).stream()
                .collect(Collectors.toMap(CatalogProduct::getReferenceId, CatalogProduct::getId, (a, b) -> a));
        List<SuggestedProductItem> result = new ArrayList<>();
        items.forEach(p -> {
            String ref = p.get("referenceId").stringValue();
            result.add(new SuggestedProductItem(ref, idByRef.get(ref), p.get("name").stringValue(),
                    p.get("overallScore").decimalValue()));
        });
        return result;
    }

    private ChatMessageResponse toResponse(ChatMessage m) {
        boolean assistant = m.getRole() == ChatRole.ASSISTANT;
        return new ChatMessageResponse(
                m.getId(),
                m.getRole(),
                m.getContent(),
                m.getProduct() == null ? null : m.getProduct().getId(),
                assistant ? m.getInScope() : null,
                readList(m.getSources(), STRING_LIST),
                readList(m.getSuggestedProducts(), SUGGESTED_LIST),
                m.getCreatedAt());
    }

    private <T> List<T> readList(String json, TypeReference<List<T>> type) {
        return json == null ? List.of() : jsonMapper.readValue(json, type);
    }

    /** limit tùy chọn, số nguyên 1..100, mặc định 50; sai → 400 (đọc dạng chuỗi như QueryParams). */
    static int parseLimit(String value) {
        if (value == null || value.isBlank()) {
            return DEFAULT_LIMIT;
        }
        try {
            int limit = Integer.parseInt(value.strip());
            if (limit >= 1 && limit <= MAX_LIMIT) {
                return limit;
            }
        } catch (NumberFormatException ignored) {
            // rơi xuống lỗi 400 bên dưới
        }
        throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Tham số 'limit' phải là số nguyên từ 1 đến " + MAX_LIMIT);
    }

    /**
     * Kiểm response C.5 theo bảng A.13; sai bất kỳ điều nào → 502, log AI_INVALID_RESPONSE. Không tự sửa hay cắt.
     * Đọc dạng JsonNode để phân biệt thiếu khóa, null và sai kiểu (chuỗi "true" không phải boolean).
     */
    static void validateResponse(JsonNode r) {
        if (r == null || !r.isObject()) {
            throw invalid("Response không phải object");
        }
        JsonNode answer = r.get("answer");
        if (answer == null || !answer.isString() || answer.stringValue().isBlank()) {
            throw invalid("answer không phải chuỗi khác rỗng");
        }
        String text = answer.stringValue();
        int length = text.codePointCount(0, text.length());
        if (length > MAX_ANSWER_CHARS) {
            throw invalid("answer dài " + length + " ký tự, tối đa " + MAX_ANSWER_CHARS);
        }
        JsonNode inScope = r.get("inScope");
        if (inScope == null || !inScope.isBoolean()) {
            throw invalid("inScope không phải boolean");
        }
        JsonNode sources = r.get("sources");
        if (sources == null || !sources.isArray()) {
            throw invalid("sources không phải mảng");
        }
        for (JsonNode s : sources) {
            if (!isNonBlankString(s)) {
                throw invalid("sources có phần tử không phải chuỗi khác rỗng");
            }
        }
        JsonNode products = r.get("suggestedProducts");
        if (products == null || !products.isArray()) {
            throw invalid("suggestedProducts không phải mảng");
        }
        for (JsonNode p : products) {
            if (!p.isObject() || !isNonBlankString(p.get("referenceId")) || !isNonBlankString(p.get("name"))) {
                throw invalid("suggestedProducts có phần tử thiếu referenceId hoặc name");
            }
            JsonNode score = p.get("overallScore");
            if (score == null || !score.isNumber()
                    || score.decimalValue().compareTo(BigDecimal.ZERO) < 0
                    || score.decimalValue().compareTo(BigDecimal.valueOf(100)) > 0) {
                throw invalid("suggestedProducts có overallScore ngoài 0–100");
            }
        }
    }

    private static boolean isNonBlankString(JsonNode n) {
        return n != null && n.isString() && !n.stringValue().isBlank();
    }

    private static AiServiceException invalid(String reason) {
        return ComplianceService.invalid(AiEndpoint.CHAT, reason);   // ghi WARN kèm lý do, như #25, #61
    }
}
