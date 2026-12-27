package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ChatMessageRepository;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.repository.CostRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.RevenueRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * #7 xóa sản phẩm, phần V2.15 (A.3 "Xóa dữ liệu"): tin chatbot không chặn việc xóa; tin gắn sản phẩm được đặt
 * product_id = NULL trước khi xóa, trong cùng transaction của delete. Chạy thật trên MySQL: ChatMessageMySqlTest.
 */
class ProductServiceTest {

    private static final Long USER_ID = 7L;
    private static final Long PRODUCT_ID = 15L;

    private ProductRepository productRepository;
    private CostRepository costRepository;
    private RevenueRepository revenueRepository;
    private ContentRepository contentRepository;
    private ChatMessageRepository chatMessageRepository;
    private ProductService service;
    private Product product;

    @BeforeEach
    void setUp() {
        productRepository = mock(ProductRepository.class);
        costRepository = mock(CostRepository.class);
        revenueRepository = mock(RevenueRepository.class);
        contentRepository = mock(ContentRepository.class);
        chatMessageRepository = mock(ChatMessageRepository.class);
        service = new ProductService(productRepository, mock(UserRepository.class), costRepository, revenueRepository,
                contentRepository, chatMessageRepository, mock(ProductImageService.class));
        product = Product.builder().id(PRODUCT_ID).name("Nhẫn").build();
        when(productRepository.findByIdAndUserId(PRODUCT_ID, USER_ID)).thenReturn(Optional.of(product));
    }

    @Test
    void delete_productWithChatMessages_clearsProductBeforeDelete_no409() {
        when(chatMessageRepository.clearProduct(PRODUCT_ID)).thenReturn(4);

        service.delete(USER_ID, PRODUCT_ID);

        InOrder order = inOrder(chatMessageRepository, productRepository);
        order.verify(chatMessageRepository).clearProduct(PRODUCT_ID);
        order.verify(productRepository).delete(product);
    }

    @Test
    void delete_blockedByCost_409_chatUntouched() {
        when(costRepository.existsByProductId(PRODUCT_ID)).thenReturn(true);

        assertThatThrownBy(() -> service.delete(USER_ID, PRODUCT_ID))
                .isInstanceOfSatisfying(BusinessException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));
        verify(chatMessageRepository, never()).clearProduct(anyLong());
        verify(productRepository, never()).delete(any());
    }

    @Test
    void delete_otherUsersProduct_404_chatUntouched() {
        assertThatThrownBy(() -> service.delete(USER_ID, 99L))
                .isInstanceOfSatisfying(BusinessException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND));
        verify(chatMessageRepository, never()).clearProduct(anyLong());
    }
}
