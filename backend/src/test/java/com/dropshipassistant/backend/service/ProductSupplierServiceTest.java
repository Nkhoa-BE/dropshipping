package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierCreateRequest;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierResponse;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierUpdateRequest;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductSupplier;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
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
 * #12–#16 với nhà cung cấp dùng chung (V2.6): #12 chỉ nhận nhà cung cấp active (404 không tồn tại, 400 đã ngừng),
 * bỏ kiểm tra sở hữu nhà cung cấp nhưng giữ sở hữu sản phẩm; liên kết cũ tới nhà cung cấp đã ngừng vẫn sửa giá
 * (#14) và áp giá vốn (#16) được, response có supplier.active.
 */
class ProductSupplierServiceTest {

    private static final Long USER_ID = 7L;

    private ProductSupplierRepository psRepository;
    private ProductRepository productRepository;
    private ProductService productService;
    private SupplierRepository supplierRepository;
    private ProductSupplierService service;

    @BeforeEach
    void setUp() {
        psRepository = mock(ProductSupplierRepository.class);
        productRepository = mock(ProductRepository.class);
        productService = mock(ProductService.class);
        supplierRepository = mock(SupplierRepository.class);
        service = new ProductSupplierService(psRepository, productRepository, productService,
                new SupplierService(supplierRepository, psRepository));
        when(psRepository.save(any(ProductSupplier.class))).thenAnswer(inv -> inv.getArgument(0));
        when(psRepository.saveAndFlush(any(ProductSupplier.class))).thenAnswer(inv -> inv.getArgument(0));
        when(productRepository.saveAndFlush(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private static Product product() {
        return Product.builder().id(15L).name("Nhẫn bạc").price(new BigDecimal("350000")).build();
    }

    @Test
    void create_activeSharedSupplier_noOwnershipCheckOnSupplier_201() {
        when(productService.getOwnedProduct(USER_ID, 15L)).thenReturn(product());
        // Nhà cung cấp do Admin tạo, không thuộc người bán nào
        when(supplierRepository.findById(4L)).thenReturn(Optional.of(
                Supplier.builder().id(4L).name("Xưởng Nghĩa Ô").active(true).build()));

        ProductSupplierResponse res = service.create(USER_ID, 15L,
                new ProductSupplierCreateRequest(4L, new BigDecimal("180000")));

        assertThat(res.supplier().id()).isEqualTo(4L);
        assertThat(res.supplier().active()).isTrue();
    }

    @Test
    void create_inactiveSupplier_400InvalidState_nothingSaved() {
        when(productService.getOwnedProduct(USER_ID, 15L)).thenReturn(product());
        when(supplierRepository.findById(4L)).thenReturn(Optional.of(
                Supplier.builder().id(4L).name("Xưởng cũ").active(false).build()));

        assertThatThrownBy(() -> service.create(USER_ID, 15L,
                new ProductSupplierCreateRequest(4L, new BigDecimal("180000"))))
                .extracting("errorCode", "message")
                .containsExactly(ErrorCode.INVALID_STATE, "Nhà cung cấp đã ngừng sử dụng");
        verify(psRepository, never()).save(any());
    }

    @Test
    void create_supplierNotExists_404() {
        when(productService.getOwnedProduct(USER_ID, 15L)).thenReturn(product());
        when(supplierRepository.findById(anyLong())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.create(USER_ID, 15L,
                new ProductSupplierCreateRequest(99L, new BigDecimal("180000"))))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    @Test
    void create_productOfAnotherUser_404_supplierNotEvenLoaded() {
        when(productService.getOwnedProduct(USER_ID, 15L))
                .thenThrow(BusinessException.notFound("Không tìm thấy sản phẩm"));

        assertThatThrownBy(() -> service.create(USER_ID, 15L,
                new ProductSupplierCreateRequest(4L, new BigDecimal("180000"))))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verify(supplierRepository, never()).findById(anyLong());
    }

    private ProductSupplier linkToInactiveSupplier() {
        ProductSupplier ps = ProductSupplier.builder().id(7L).product(product())
                .supplier(Supplier.builder().id(4L).name("Xưởng cũ").active(false).build())
                .sourcePrice(new BigDecimal("180000")).build();
        when(psRepository.findByIdAndProductUserId(7L, USER_ID)).thenReturn(Optional.of(ps));
        return ps;
    }

    @Test
    void update_oldLinkToInactiveSupplier_stillWorks() {
        linkToInactiveSupplier();

        ProductSupplierResponse res = service.update(USER_ID, 7L, new ProductSupplierUpdateRequest(new BigDecimal("175000")));

        assertThat(res.sourcePrice()).isEqualByComparingTo("175000");
        assertThat(res.supplier().active()).isFalse();
    }

    @Test
    void applyCost_oldLinkToInactiveSupplier_stillWorks() {
        linkToInactiveSupplier();

        ProductResponse res = service.applyCost(USER_ID, 7L);

        assertThat(res.cost()).isEqualByComparingTo("180000");
    }

    @Test
    void delete_oldLinkToInactiveSupplier_stillWorks() {
        ProductSupplier ps = linkToInactiveSupplier();

        service.delete(USER_ID, 7L);

        verify(psRepository).delete(ps);
    }
}
