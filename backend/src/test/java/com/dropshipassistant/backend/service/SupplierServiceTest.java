package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.supplier.SupplierDetailResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Phía USER của nhà cung cấp dùng chung (V2.6): #9 chỉ active + productCount của người gọi,
 * #52 404 với nhà cung cấp đã ngừng mà người gọi không gắn, #12 chọn nhà cung cấp (404 / 400 đã ngừng).
 * (Thay SupplierServiceSummaryTest của V2.4.)
 */
class SupplierServiceTest {

    private static final Long USER_ID = 7L;

    record Count(Long getId, Long getTotal) implements IdCount { }

    private SupplierRepository supplierRepository;
    private ProductSupplierRepository psRepository;
    private SupplierService service;

    @BeforeEach
    void setUp() {
        supplierRepository = mock(SupplierRepository.class);
        psRepository = mock(ProductSupplierRepository.class);
        service = new SupplierService(supplierRepository, psRepository);
    }

    private static Supplier supplier(long id, String name, boolean active) {
        return Supplier.builder().id(id).name(name).active(active).build();
    }

    @Test
    void findActiveSummary_onlyActiveQuery_countsOfCaller_zeroWhenUnlinked() {
        when(supplierRepository.findByActiveTrueOrderByNameAscIdAsc()).thenReturn(List.of(
                supplier(5L, "CJ Dropshipping", true), supplier(2L, "Kho B", true)));
        when(psRepository.countPerSupplier(USER_ID)).thenReturn(List.of(new Count(2L, 3L)));

        List<SupplierSummaryResponse> result = service.findActiveSummary(USER_ID);

        assertThat(result).extracting(SupplierSummaryResponse::id).containsExactly(5L, 2L);
        assertThat(result).extracting(SupplierSummaryResponse::productCount).containsExactly(0L, 3L);
        assertThat(result).extracting(SupplierSummaryResponse::linkedProductCount).containsOnlyNulls();
        assertThat(result).extracting(SupplierSummaryResponse::productCategories).containsOnly("[]");
        // Không bao giờ dùng truy vấn lấy cả nhà cung cấp đã ngừng
        verify(supplierRepository, never()).findAll();
    }

    @Test
    void findDetail_active_notLinked_200_withZeroCount() {
        when(supplierRepository.findById(5L)).thenReturn(Optional.of(supplier(5L, "Kho A", true)));
        when(psRepository.countBySupplierIdAndProductUserId(5L, USER_ID)).thenReturn(0L);

        SupplierDetailResponse res = service.findDetail(USER_ID, 5L);

        assertThat(res.id()).isEqualTo(5L);
        assertThat(res.productCount()).isZero();
        assertThat(res.linkedProductCount()).isNull();
    }

    @Test
    void findDetail_inactive_notLinkedByCaller_404() {
        when(supplierRepository.findById(5L)).thenReturn(Optional.of(supplier(5L, "Kho A", false)));
        when(psRepository.countBySupplierIdAndProductUserId(5L, USER_ID)).thenReturn(0L);

        assertThatThrownBy(() -> service.findDetail(USER_ID, 5L))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    @Test
    void findDetail_inactive_butCallerStillLinked_200() {
        when(supplierRepository.findById(5L)).thenReturn(Optional.of(supplier(5L, "Kho A", false)));
        when(psRepository.countBySupplierIdAndProductUserId(5L, USER_ID)).thenReturn(2L);

        SupplierDetailResponse res = service.findDetail(USER_ID, 5L);

        assertThat(res.active()).isFalse();
        assertThat(res.productCount()).isEqualTo(2L);
    }

    @Test
    void findDetail_notExists_404() {
        when(supplierRepository.findById(anyLong())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findDetail(USER_ID, 99L))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    @Test
    void getActiveSupplier_inactive_400InvalidState() {
        when(supplierRepository.findById(5L)).thenReturn(Optional.of(supplier(5L, "Kho A", false)));

        assertThatThrownBy(() -> service.getActiveSupplier(5L))
                .extracting("errorCode", "message")
                .containsExactly(ErrorCode.INVALID_STATE, "Nhà cung cấp đã ngừng sử dụng");
    }
}
