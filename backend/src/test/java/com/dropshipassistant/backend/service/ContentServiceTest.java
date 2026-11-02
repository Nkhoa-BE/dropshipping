package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.content.ContentGenerateRequest;
import com.dropshipassistant.backend.dto.content.ContentRequest;
import com.dropshipassistant.backend.dto.content.ContentResponse;
import com.dropshipassistant.backend.dto.content.ai.AiContentRequest;
import com.dropshipassistant.backend.dto.content.ai.AiContentResponse;
import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.ContentStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import jakarta.validation.Validation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;

import java.util.Collections;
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
 * Kiểm tra logic #19–#24: request gửi AI đúng C.2, phản hồi AI qua cùng quy tắc #21 (A.11),
 * chặn IDOR, bảng chuyển trạng thái A.3. Dùng AiGateway và Validator thật.
 */
class ContentServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long PRODUCT_ID = 15L;
    private static final Long CONTENT_ID = 10L;

    private ProductRepository productRepository;
    private ContentRepository contentRepository;
    private AiServiceClient client;
    private AiUsageLogger logger;
    private ContentService service;
    private Product product;

    @BeforeEach
    void setUp() {
        productRepository = mock(ProductRepository.class);
        contentRepository = mock(ContentRepository.class);
        client = mock(AiServiceClient.class);
        logger = mock(AiUsageLogger.class);
        service = new ContentService(productRepository, contentRepository, new AiGateway(client, logger),
                Validation.buildDefaultValidatorFactory().getValidator());

        product = Product.builder().id(PRODUCT_ID).name("Nhẫn bạc").category("Nhẫn").description(null).build();
        when(productRepository.findByIdAndUserId(PRODUCT_ID, USER_ID)).thenReturn(Optional.of(product));
        when(contentRepository.save(any(Content.class))).thenAnswer(inv -> inv.getArgument(0));
        when(contentRepository.saveAndFlush(any(Content.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private void aiReturns(AiContentResponse response) {
        when(client.post(eq(AiEndpoint.CONTENT_GENERATE), any(), eq(AiContentResponse.class))).thenReturn(response);
    }

    private Content ownedContent(ContentStatus status) {
        Content c = Content.builder().id(CONTENT_ID).product(product).title("t").description("d").status(status).build();
        when(contentRepository.findByIdAndProductUserId(CONTENT_ID, USER_ID)).thenReturn(Optional.of(c));
        return c;
    }

    @Test
    void generate_success_savesDraftAndReturnsMissingInfo() {
        aiReturns(new AiContentResponse(" Nhẫn bạc thời trang ", "Nhẫn làm từ bạc.",
                List.of("nhẫn bạc", " nhẫn nữ "), List.of("#nhẫnbạc"), List.of("kích thước")));

        ContentResponse result = service.generate(USER_ID, PRODUCT_ID, null);   // body vắng mặt

        ArgumentCaptor<AiContentRequest> req = ArgumentCaptor.forClass(AiContentRequest.class);
        verify(client).post(eq(AiEndpoint.CONTENT_GENERATE), req.capture(), eq(AiContentResponse.class));
        assertThat(req.getValue()).isEqualTo(new AiContentRequest(PRODUCT_ID, "Nhẫn bạc", "Nhẫn", null, "generate"));

        ArgumentCaptor<Content> saved = ArgumentCaptor.forClass(Content.class);
        verify(contentRepository).save(saved.capture());
        assertThat(saved.getValue().getTitle()).isEqualTo("Nhẫn bạc thời trang");
        assertThat(saved.getValue().getKeywords()).isEqualTo("nhẫn bạc,nhẫn nữ");
        assertThat(saved.getValue().getStatus()).isEqualTo(ContentStatus.DRAFT);

        assertThat(result.keywords()).containsExactly("nhẫn bạc", "nhẫn nữ");
        assertThat(result.missingInfo()).containsExactly("kích thước");
        verify(logger).record(eq(USER_ID), eq(AiFeature.CONTENT_GENERATION), eq(true), isNull(), anyInt());
    }

    @Test
    void generate_productNotOwned_404_withoutCallingAi() {
        assertThatThrownBy(() -> service.generate(99L, PRODUCT_ID, new ContentGenerateRequest("generate")))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verifyNoInteractions(client, logger);
    }

    @Test
    void generate_aiBreaksA11Rules_502_invalidResponse_notSaved() {
        // description > 5000 và có từ khóa rỗng: lưu vào thì #21 sẽ trả 400 dù người dùng không sửa gì
        aiReturns(new AiContentResponse("Tiêu đề", "x".repeat(5001),
                List.of("nhẫn", "  "), Collections.nCopies(31, "#a"), null));

        assertThatThrownBy(() -> service.generate(USER_ID, PRODUCT_ID, null))
                .isInstanceOfSatisfying(AiServiceException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.AI_SERVICE_ERROR);
                    assertThat(ex.getLogCode()).isEqualTo("AI_INVALID_RESPONSE");
                    assertThat(ex.getCause().getMessage())
                            .contains("description").contains("keywords[1]").contains("hashtags");
                });
        verify(contentRepository, never()).save(any());
        verify(logger).record(eq(USER_ID), eq(AiFeature.CONTENT_GENERATION), eq(false),
                eq("AI_INVALID_RESPONSE"), anyInt());
    }

    @Test
    void generate_aiKeywordWithComma_502() {
        aiReturns(new AiContentResponse("T", "D", List.of("nhẫn, bạc"), null, null));

        assertThatThrownBy(() -> service.generate(USER_ID, PRODUCT_ID, null)).isInstanceOf(AiServiceException.class);
        verify(contentRepository, never()).save(any());
    }

    @Test
    void generate_nullListsAndMissingInfo_ok() {
        aiReturns(new AiContentResponse("T", "D", null, null, null));

        ContentResponse result = service.generate(USER_ID, PRODUCT_ID, null);

        assertThat(result.keywords()).isEmpty();
        assertThat(result.hashtags()).isEmpty();
        assertThat(result.missingInfo()).isEmpty();
    }

    @Test
    void update_readyGoesBackToDraft_andJoinsLists() {
        Content c = ownedContent(ContentStatus.READY);

        ContentResponse result = service.update(USER_ID, CONTENT_ID,
                new ContentRequest(" Mới ", "Mô tả", List.of(" a ", "b"), List.of()));

        assertThat(c.getStatus()).isEqualTo(ContentStatus.DRAFT);
        assertThat(c.getTitle()).isEqualTo("Mới");
        assertThat(c.getKeywords()).isEqualTo("a,b");
        assertThat(c.getHashtags()).isNull();
        assertThat(result.missingInfo()).isNull();
    }

    @Test
    void update_notOwned_404() {
        assertThatThrownBy(() -> service.update(99L, CONTENT_ID, new ContentRequest("t", "d", null, null)))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    /** Toàn bộ bảng A.3: hành động, trạng thái hiện tại, kết quả mong đợi (OK hoặc INVALID_STATE). */
    @ParameterizedTest(name = "{0} khi {1} → {2}")
    @CsvSource({
            "ready,   DRAFT,    READY",
            "ready,   READY,    INVALID_STATE",
            "ready,   ARCHIVED, INVALID_STATE",
            "archive, DRAFT,    ARCHIVED",
            "archive, READY,    ARCHIVED",
            "archive, ARCHIVED, INVALID_STATE",
            "restore, ARCHIVED, DRAFT",
            "restore, DRAFT,    INVALID_STATE",
            "restore, READY,    INVALID_STATE"
    })
    void transitions_followA3Table(String action, ContentStatus from, String expected) {
        Content c = ownedContent(from);
        Runnable call = switch (action) {
            case "ready" -> () -> service.ready(USER_ID, CONTENT_ID);
            case "archive" -> () -> service.archive(USER_ID, CONTENT_ID);
            default -> () -> service.restore(USER_ID, CONTENT_ID);
        };

        if ("INVALID_STATE".equals(expected)) {
            assertThatThrownBy(call::run).extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATE);
            assertThat(c.getStatus()).isEqualTo(from);
            verify(contentRepository, never()).saveAndFlush(any());
        } else {
            call.run();
            assertThat(c.getStatus()).isEqualTo(ContentStatus.valueOf(expected));
        }
    }
}
