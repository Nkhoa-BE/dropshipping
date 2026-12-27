package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductImage;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ProductImageRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/** Ảnh sản phẩm tự thêm (Contract V2.16, A.4). */
class ProductImageServiceTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1};
    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1};
    private static final byte[] WEBP = {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P', 1};

    private final ProductImageRepository repository = mock(ProductImageRepository.class);
    private final ProductImageService service = new ProductImageService(repository);
    private final Product product = Product.builder().id(15L).imageId("cu").build();

    private static String dataUrl(String type, byte[] data) {
        return "data:" + type + ";base64," + Base64.getEncoder().encodeToString(data);
    }

    @Test
    void null_keepsCurrentImage() {
        service.apply(product, null);
        assertThat(product.getImageId()).isEqualTo("cu");
        verifyNoInteractions(repository);
    }

    @Test
    void blank_removesImage() {
        service.apply(product, "");
        assertThat(product.getImageId()).isNull();
        verify(repository).deleteByProductId(15L);
        verify(repository, never()).save(any());
    }

    @Test
    void newImage_replacesOld_withNewId_andTypeFromBytes() {
        service.apply(product, dataUrl("image/jpeg", PNG)); // khai JPEG nhưng byte là PNG

        ArgumentCaptor<ProductImage> saved = ArgumentCaptor.forClass(ProductImage.class);
        InOrder order = inOrder(repository);
        order.verify(repository).deleteByProductId(15L);
        order.verify(repository).save(saved.capture());
        assertThat(saved.getValue().getContentType()).isEqualTo("image/png");
        assertThat(saved.getValue().getData()).isEqualTo(PNG);
        assertThat(product.getImageId()).isEqualTo(saved.getValue().getId()).hasSize(36);
    }

    @Test
    void detectType_threeFormats() {
        assertThat(ProductImageService.detectType(JPG)).isEqualTo("image/jpeg");
        assertThat(ProductImageService.detectType(WEBP)).isEqualTo("image/webp");
        assertThat(ProductImageService.detectType(new byte[0])).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "https://example.test/a.jpg",
            "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
            "data:image/png;base64,PHN2Zz48L3N2Zz4=",
            "data:image/png;base64,khong phai base64!",
            "data:image/png;base64,"})
    void invalid_400_imageUntouched(String image) {
        assertInvalid(image);
    }

    @Test
    void overOneMegabyte_400() {
        byte[] big = new byte[ProductImageService.MAX_BYTES + 1];
        System.arraycopy(PNG, 0, big, 0, PNG.length);
        assertInvalid(dataUrl("image/png", big));
    }

    private void assertInvalid(String image) {
        assertThatThrownBy(() -> service.apply(product, image))
                .isInstanceOfSatisfying(BusinessException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        assertThat(product.getImageId()).isEqualTo("cu");
        verifyNoInteractions(repository);
    }
}
