package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.product.ProductSummaryResponse;
import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductAnalysis;
import com.dropshipassistant.backend.entity.enums.ContentStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductAnalysisRepository;
import com.dropshipassistant.backend.repository.ProductContentStatus;
import com.dropshipassistant.backend.repository.ProductReadyContent;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra #4, #5 (Contract A.4, dòng 14): rank cùng hạng khi bằng điểm, null khi chưa phân tích,
 * analyzedCount, sourceCount mặc định 0, trạng thái nội dung mới nhất, readyContentId (dòng 16), 404 khi không thuộc người dùng.
 */
class ProductSummaryServiceTest {

    private static final Long USER_ID = 7L;

    private ProductRepository productRepository;
    private ProductAnalysisRepository analysisRepository;
    private ProductSupplierRepository psRepository;
    private ContentRepository contentRepository;
    private ProductSummaryService service;

    record Count(Long getId, Long getTotal) implements IdCount { }

    record Status(Long getProductId, ContentStatus getStatus) implements ProductContentStatus { }

    record Ready(Long getProductId, Long getContentId) implements ProductReadyContent { }

    @BeforeEach
    void setUp() {
        productRepository = mock(ProductRepository.class);
        analysisRepository = mock(ProductAnalysisRepository.class);
        psRepository = mock(ProductSupplierRepository.class);
        contentRepository = mock(ContentRepository.class);
        service = new ProductSummaryService(productRepository, analysisRepository, psRepository, contentRepository);
    }

    private static Product product(long id) {
        return Product.builder().id(id).name("SP " + id).price(new BigDecimal("100000.00")).build();
    }

    private static ProductAnalysis analysis(Product p, String score) {
        return ProductAnalysis.builder().product(p).overallScore(new BigDecimal(score))
                .competitivenessScore(new BigDecimal("50.00")).similarProducts("[]").build();
    }

    @Test
    void findAll_ranksWithTies_nullsForUnanalyzed_andDefaults() {
        Product p1 = product(1), p2 = product(2), p3 = product(3), p4 = product(4), p5 = product(5);
        when(productRepository.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID)).thenReturn(List.of(p5, p4, p3, p2, p1));
        // Đã sắp giảm dần như repository trả về; 78.4 và 78.40 phải cùng hạng
        when(analysisRepository.findByProductUserIdOrderByOverallScoreDesc(USER_ID)).thenReturn(List.of(
                analysis(p2, "90.00"), analysis(p1, "78.40"), analysis(p3, "78.4"), analysis(p4, "60.00")));
        when(psRepository.countPerProduct(USER_ID)).thenReturn(List.of(new Count(1L, 2L)));
        when(contentRepository.findLatestStatusByUser(USER_ID)).thenReturn(List.of(new Status(1L, ContentStatus.READY)));
        when(contentRepository.findLatestByUserAndStatus(USER_ID, ContentStatus.READY)).thenReturn(List.of(new Ready(1L, 26L)));

        Map<Long, ProductSummaryResponse> byId = new HashMap<>();
        service.findAll(USER_ID).forEach(r -> byId.put(r.id(), r));

        assertThat(byId.get(2L).rank()).isEqualTo(1);
        assertThat(byId.get(1L).rank()).isEqualTo(2);
        assertThat(byId.get(3L).rank()).isEqualTo(2);
        assertThat(byId.get(4L).rank()).isEqualTo(4);              // dãy 1, 2, 2, 4
        assertThat(byId.get(1L).analyzedCount()).isEqualTo(4);
        assertThat(byId.get(1L).sourceCount()).isEqualTo(2);
        assertThat(byId.get(1L).latestContentStatus()).isEqualTo(ContentStatus.READY);
        assertThat(byId.get(1L).readyContentId()).isEqualTo(26L);

        ProductSummaryResponse unanalyzed = byId.get(5L);
        assertThat(unanalyzed.overallScore()).isNull();
        assertThat(unanalyzed.rank()).isNull();
        assertThat(unanalyzed.analyzedCount()).isNull();
        assertThat(unanalyzed.sourceCount()).isZero();
        assertThat(unanalyzed.latestContentStatus()).isNull();
        assertThat(unanalyzed.readyContentId()).isNull();
    }

    /**
     * V2.5 dòng 12: sau khi kết quả của sản phẩm cấm (p2, điểm cao nhất) bị xóa, repository chỉ còn trả p1, p3.
     * Hạng của sản phẩm khác dịch lên, analyzedCount giảm, p2 thành "chưa phân tích".
     */
    @Test
    void findAll_afterProhibitedAnalysisDeleted_ranksShiftAndCountDrops() {
        Product p1 = product(1), p2 = product(2), p3 = product(3);
        when(productRepository.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID)).thenReturn(List.of(p3, p2, p1));
        when(psRepository.countPerProduct(USER_ID)).thenReturn(List.of());
        when(contentRepository.findLatestStatusByUser(USER_ID)).thenReturn(List.of());
        when(contentRepository.findLatestByUserAndStatus(USER_ID, ContentStatus.READY)).thenReturn(List.of());

        // Trước khi xóa: p2 hạng 1, p1 hạng 2, p3 hạng 3, analyzedCount 3
        when(analysisRepository.findByProductUserIdOrderByOverallScoreDesc(USER_ID)).thenReturn(List.of(
                analysis(p2, "90.00"), analysis(p1, "80.00"), analysis(p3, "70.00")));
        Map<Long, ProductSummaryResponse> before = new HashMap<>();
        service.findAll(USER_ID).forEach(r -> before.put(r.id(), r));
        assertThat(before.get(1L).rank()).isEqualTo(2);
        assertThat(before.get(1L).analyzedCount()).isEqualTo(3);

        // Sau khi xóa kết quả của p2
        when(analysisRepository.findByProductUserIdOrderByOverallScoreDesc(USER_ID)).thenReturn(List.of(
                analysis(p1, "80.00"), analysis(p3, "70.00")));
        Map<Long, ProductSummaryResponse> after = new HashMap<>();
        service.findAll(USER_ID).forEach(r -> after.put(r.id(), r));

        assertThat(after.get(1L).rank()).isEqualTo(1);
        assertThat(after.get(3L).rank()).isEqualTo(2);
        assertThat(after.get(1L).analyzedCount()).isEqualTo(2);
        assertThat(after.get(2L).overallScore()).isNull();
        assertThat(after.get(2L).rank()).isNull();
        assertThat(after.get(2L).analyzedCount()).isNull();
    }

    /** Tình huống Khoa báo: #26 SẴN SÀNG rồi tạo #27 NHÁP → mới nhất là NHÁP nhưng vẫn còn bản sẵn sàng #26. */
    @Test
    void findAll_newDraftAfterReady_keepsReadyContentId() {
        when(productRepository.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID)).thenReturn(List.of(product(1)));
        when(analysisRepository.findByProductUserIdOrderByOverallScoreDesc(USER_ID)).thenReturn(List.of());
        when(psRepository.countPerProduct(USER_ID)).thenReturn(List.of());
        when(contentRepository.findLatestStatusByUser(USER_ID)).thenReturn(List.of(new Status(1L, ContentStatus.DRAFT)));
        when(contentRepository.findLatestByUserAndStatus(USER_ID, ContentStatus.READY)).thenReturn(List.of(new Ready(1L, 26L)));

        ProductSummaryResponse r = service.findAll(USER_ID).get(0);

        assertThat(r.latestContentStatus()).isEqualTo(ContentStatus.DRAFT);
        assertThat(r.readyContentId()).isEqualTo(26L);
    }

    @Test
    void findAll_keepsListOrderFromRepository() {
        when(productRepository.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID)).thenReturn(List.of(product(9), product(3)));
        when(analysisRepository.findByProductUserIdOrderByOverallScoreDesc(USER_ID)).thenReturn(List.of());
        when(psRepository.countPerProduct(USER_ID)).thenReturn(List.of());
        when(contentRepository.findLatestStatusByUser(USER_ID)).thenReturn(List.of());
        when(contentRepository.findLatestByUserAndStatus(USER_ID, ContentStatus.READY)).thenReturn(List.of());

        assertThat(service.findAll(USER_ID)).extracting(ProductSummaryResponse::id).containsExactly(9L, 3L);
    }

    @Test
    void findById_analyzed_usesSameRankDefinition() {
        Product p = product(1);
        when(productRepository.findByIdAndUserId(1L, USER_ID)).thenReturn(Optional.of(p));
        when(analysisRepository.findByProductId(1L)).thenReturn(Optional.of(analysis(p, "78.40")));
        when(analysisRepository.countByProductUserIdAndOverallScoreGreaterThan(USER_ID, new BigDecimal("78.40"))).thenReturn(1L);
        when(analysisRepository.countByProductUserId(USER_ID)).thenReturn(4L);
        when(psRepository.countByProductId(1L)).thenReturn(3L);
        when(contentRepository.findFirstByProductIdOrderByCreatedAtDescIdDesc(1L))
                .thenReturn(Optional.of(Content.builder().status(ContentStatus.DRAFT).build()));
        when(contentRepository.findFirstByProductIdAndStatusOrderByUpdatedAtDescIdDesc(1L, ContentStatus.READY))
                .thenReturn(Optional.of(Content.builder().id(26L).status(ContentStatus.READY).build()));

        ProductSummaryResponse r = service.findById(USER_ID, 1L);

        assertThat(r.rank()).isEqualTo(2);
        assertThat(r.analyzedCount()).isEqualTo(4);
        assertThat(r.sourceCount()).isEqualTo(3);
        assertThat(r.latestContentStatus()).isEqualTo(ContentStatus.DRAFT);
        assertThat(r.readyContentId()).isEqualTo(26L);
    }

    @Test
    void findById_notAnalyzed_nullsWithoutCounting() {
        when(productRepository.findByIdAndUserId(1L, USER_ID)).thenReturn(Optional.of(product(1)));
        when(analysisRepository.findByProductId(1L)).thenReturn(Optional.empty());
        when(contentRepository.findFirstByProductIdOrderByCreatedAtDescIdDesc(1L)).thenReturn(Optional.empty());
        when(contentRepository.findFirstByProductIdAndStatusOrderByUpdatedAtDescIdDesc(1L, ContentStatus.READY))
                .thenReturn(Optional.empty());

        ProductSummaryResponse r = service.findById(USER_ID, 1L);

        assertThat(r.overallScore()).isNull();
        assertThat(r.rank()).isNull();
        assertThat(r.analyzedCount()).isNull();
        assertThat(r.latestContentStatus()).isNull();
        assertThat(r.readyContentId()).isNull();
        verify(analysisRepository, never()).countByProductUserId(anyLong());
    }

    @Test
    void findById_notOwned_404() {
        assertThatThrownBy(() -> service.findById(99L, 1L))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verify(analysisRepository, never()).findByProductId(any());
    }
}
