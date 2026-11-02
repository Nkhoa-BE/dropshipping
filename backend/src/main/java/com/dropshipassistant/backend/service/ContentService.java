package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.content.ContentGenerateRequest;
import com.dropshipassistant.backend.dto.content.ContentRequest;
import com.dropshipassistant.backend.dto.content.ContentResponse;
import com.dropshipassistant.backend.dto.content.ai.AiContentRequest;
import com.dropshipassistant.backend.dto.content.ai.AiContentResponse;
import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.enums.ContentStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.util.ContentTextList;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * API #19–#24: sinh nội dung bằng AI, danh sách, sửa và chuyển trạng thái (Contract A.3, A.11, C.2).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ContentService {

    private final ProductRepository productRepository;
    private final ContentRepository contentRepository;
    private final AiGateway aiGateway;
    private final Validator validator;

    /**
     * #19. Không đặt @Transactional: AI có thể chạy tới 60 giây, không giữ kết nối CSDL trong lúc chờ.
     * AI lỗi hoặc phản hồi sai quy tắc → exception bay ra trước khi save nên không lưu Content.
     */
    public ContentResponse generate(Long userId, Long productId, ContentGenerateRequest request) {
        Product product = getOwnedProduct(userId, productId);

        AiContentRequest aiRequest = new AiContentRequest(product.getId(), product.getName(),
                product.getCategory(), product.getDescription(), ContentGenerateRequest.typeOf(request));
        AiContentResponse ai = aiGateway.call(userId, AiEndpoint.CONTENT_GENERATE, aiRequest,
                AiContentResponse.class, this::validateAiResponse);

        Content content = Content.builder().product(product).build();   // status mặc định DRAFT
        applyFields(content, toRules(ai));
        Content saved = contentRepository.save(content);

        List<String> missingInfo = ai.missingInfo() == null ? List.of()
                : ai.missingInfo().stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).toList();
        return ContentResponse.from(saved, missingInfo);
    }

    @Transactional(readOnly = true)
    public List<ContentResponse> findByProduct(Long userId, Long productId) {
        getOwnedProduct(userId, productId);
        return contentRepository.findByProductIdOrderByCreatedAtDescIdDesc(productId).stream()
                .map(ContentResponse::from)
                .toList();
    }

    /** #21. Dữ liệu đã qua @Valid ở controller. READY/ARCHIVED → DRAFT; DRAFT giữ nguyên (A.3). */
    @Transactional
    public ContentResponse update(Long userId, Long contentId, ContentRequest request) {
        Content content = getOwnedContent(userId, contentId);
        applyFields(content, request);
        content.setStatus(ContentStatus.DRAFT);
        return ContentResponse.from(contentRepository.saveAndFlush(content));
    }

    /** #22: DRAFT → READY. */
    @Transactional
    public ContentResponse ready(Long userId, Long contentId) {
        return transition(userId, contentId, Set.of(ContentStatus.DRAFT), ContentStatus.READY);
    }

    /** #23: DRAFT, READY → ARCHIVED. */
    @Transactional
    public ContentResponse archive(Long userId, Long contentId) {
        return transition(userId, contentId, Set.of(ContentStatus.DRAFT, ContentStatus.READY), ContentStatus.ARCHIVED);
    }

    /** #24: ARCHIVED → DRAFT. */
    @Transactional
    public ContentResponse restore(Long userId, Long contentId) {
        return transition(userId, contentId, Set.of(ContentStatus.ARCHIVED), ContentStatus.DRAFT);
    }

    /**
     * Bảng chuyển trạng thái A.3 viết thành (trạng thái được phép, trạng thái đích) cho từng hành động,
     * đọc là đối chiếu được với bảng. Chuyển không có trong bảng → 400 INVALID_STATE.
     */
    private ContentResponse transition(Long userId, Long contentId, Set<ContentStatus> allowedFrom, ContentStatus to) {
        Content content = getOwnedContent(userId, contentId);
        if (!allowedFrom.contains(content.getStatus())) {
            throw BusinessException.invalidState(
                    "Không thể chuyển nội dung từ " + content.getStatus() + " sang " + to);
        }
        content.setStatus(to);
        return ContentResponse.from(contentRepository.saveAndFlush(content));
    }

    /**
     * Kiểm tra phản hồi AI bằng ĐÚNG bộ quy tắc của #21 (annotation trên ContentRequest, Contract A.11).
     * Sai → 502, log AI_INVALID_RESPONSE, không lưu. Không tự cắt ngắn/sửa dữ liệu AI.
     */
    void validateAiResponse(AiContentResponse ai) {
        Set<ConstraintViolation<ContentRequest>> violations = validator.validate(toRules(ai));
        if (!violations.isEmpty()) {
            String reason = violations.stream()
                    .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                    .sorted()
                    .collect(Collectors.joining("; "));
            log.warn("Phản hồi /content/generate sai quy tắc A.11: {}", reason);
            throw AiServiceException.invalidResponse(new IllegalStateException(reason));
        }
    }

    private static ContentRequest toRules(AiContentResponse ai) {
        return new ContentRequest(ai.title(), ai.description(), ai.keywords(), ai.hashtags());
    }

    /** Ghi 4 trường đã kiểm tra hợp lệ; bỏ khoảng trắng hai đầu (A.11). */
    private static void applyFields(Content content, ContentRequest fields) {
        content.setTitle(fields.title().trim());
        content.setDescription(fields.description().trim());
        content.setKeywords(ContentTextList.join(fields.keywords()));
        content.setHashtags(ContentTextList.join(fields.hashtags()));
    }

    private Product getOwnedProduct(Long userId, Long productId) {
        return productRepository.findByIdAndUserId(productId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy sản phẩm"));
    }

    private Content getOwnedContent(Long userId, Long contentId) {
        // Không thuộc người dùng cũng trả 404 như không tồn tại (chặn IDOR)
        return contentRepository.findByIdAndProductUserId(contentId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy nội dung"));
    }
}
