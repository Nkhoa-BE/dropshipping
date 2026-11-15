package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.supplier.SupplierDetailResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierRequest;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.entity.enums.PaymentMethod;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * #53–#58 (V2.6, rút gọn V2.7): 409 trùng tên (kể cả hai request cùng lúc), chuẩn hóa dữ liệu, CJ không ngừng
 * sử dụng/không đổi tên được, deactivate/activate idempotent, 404. Lỗi 400 của Bean Validation (email, URL,
 * số âm, thiếu liên hệ) kiểm tra ở SupplierApiWebTest vì chỉ chạy khi đi qua controller.
 */
class AdminSupplierServiceTest {

    record Count(Long getId, Long getTotal) implements IdCount { }

    private SupplierRepository supplierRepository;
    private ProductSupplierRepository psRepository;
    private AdminSupplierService service;

    @BeforeEach
    void setUp() {
        supplierRepository = mock(SupplierRepository.class);
        psRepository = mock(ProductSupplierRepository.class);
        service = new AdminSupplierService(supplierRepository, psRepository, JsonMapper.builder().build());
        when(supplierRepository.saveAndFlush(any(Supplier.class))).thenAnswer(inv -> {
            Supplier s = inv.getArgument(0);
            if (s.getId() == null) {
                s.setId(50L);
            }
            return s;
        });
    }

    /** Request tối thiểu hợp lệ: tên, số điện thoại (thỏa "ít nhất một liên hệ"). */
    static SupplierRequest req(String name) {
        return new SupplierRequest(name, null, null, null, null, "0901234567", null, null,
                null, null, null, null, null, null, null, null, null);
    }

    private static Supplier existing(long id, String name, boolean active) {
        return Supplier.builder().id(id).name(name).active(active).build();
    }

    // ---------- #55 ----------

    @Test
    void create_normalizes_blankToNull_lowercaseEmail_jsonListsDedupedInOrder() {
        SupplierRequest r = new SupplierRequest("  Công ty TNHH Trang Sức Á Châu ", "12 Lê Lợi, Q.1, TP.HCM", "",
                "Trần Thị Bình", "Trưởng phòng KD", "0901 234 567", "Sales@AChau.VN", "https://achau.vn",
                "0071001234567", "CONG TY TNHH TRANG SUC A CHAU", "Vietcombank", " ",
                List.of(PaymentMethod.BANK_TRANSFER, PaymentMethod.COD, PaymentMethod.BANK_TRANSFER),
                List.of("Nhẫn", " Bông tai ", "Nhẫn"), "5.000 sản phẩm/tháng", 3, 10);

        SupplierDetailResponse res = service.create(r);

        ArgumentCaptor<Supplier> saved = ArgumentCaptor.forClass(Supplier.class);
        verify(supplierRepository).saveAndFlush(saved.capture());
        Supplier s = saved.getValue();
        assertThat(s.getName()).isEqualTo("Công ty TNHH Trang Sức Á Châu");
        assertThat(s.getAddress()).isNull();
        assertThat(s.getBankBranch()).isNull();
        assertThat(s.getPhone()).isEqualTo("0901 234 567");
        assertThat(s.getEmail()).isEqualTo("sales@achau.vn");
        assertThat(s.getPaymentMethods()).isEqualTo("[\"BANK_TRANSFER\",\"COD\"]");
        assertThat(s.getProductCategories()).isEqualTo("[\"Nhẫn\",\"Bông tai\"]");
        assertThat(s.getActive()).isTrue();

        assertThat(res.id()).isEqualTo(50L);
        assertThat(res.linkedProductCount()).isZero();
        assertThat(res.productCount()).isNull();
    }

    @Test
    void create_emptyLists_storedNull_returnedAsEmptyArray() {
        SupplierRequest r = new SupplierRequest("Kho mới", null, null, null, null, null, null, "https://kho.vn",
                null, null, null, null, List.of(), List.of(), null, null, null);

        SupplierDetailResponse res = service.create(r);

        assertThat(res.paymentMethods()).isEqualTo("[]");
        assertThat(res.productCategories()).isEqualTo("[]");
    }

    @Test
    void create_duplicateName_409_withAccentInsensitiveHint() {
        when(supplierRepository.existsByName("Xuong A")).thenReturn(true);

        assertThatThrownBy(() -> service.create(req("Xuong A")))
                .extracting("errorCode", "message")
                .containsExactly(ErrorCode.CONFLICT, AdminSupplierService.DUPLICATE_NAME);
        assertThat(AdminSupplierService.DUPLICATE_NAME).contains("Xưởng A").contains("Xuong A");
        verify(supplierRepository, never()).saveAndFlush(any());
    }

    @Test
    void create_concurrentRequestHitsUnique_409_sameMessage() {
        when(supplierRepository.saveAndFlush(any(Supplier.class)))
                .thenThrow(new DataIntegrityViolationException("uk_suppliers_name"));

        assertThatThrownBy(() -> service.create(req("Kho mới")))
                .extracting("errorCode", "message")
                .containsExactly(ErrorCode.CONFLICT, AdminSupplierService.DUPLICATE_NAME);
    }

    // ---------- #56 ----------

    @Test
    void update_duplicateNameOfOtherSupplier_409() {
        when(supplierRepository.findById(3L)).thenReturn(Optional.of(existing(3L, "Kho A", true)));
        when(supplierRepository.existsByNameAndIdNot("Kho B", 3L)).thenReturn(true);

        assertThatThrownBy(() -> service.update(3L, req("Kho B")))
                .extracting("errorCode").isEqualTo(ErrorCode.CONFLICT);
    }

    @Test
    void update_sameNameOwnRecord_ok_keepsActiveFlag() {
        Supplier s = existing(3L, "Kho A", false);
        when(supplierRepository.findById(3L)).thenReturn(Optional.of(s));
        when(psRepository.countBySupplierId(3L)).thenReturn(4L);

        SupplierDetailResponse res = service.update(3L, req("Kho A"));

        assertThat(res.phone()).isEqualTo("0901234567");
        assertThat(res.active()).isFalse();            // PUT không đổi active
        assertThat(res.linkedProductCount()).isEqualTo(4L);
    }

    @Test
    void update_renameCj_400InvalidState() {
        when(supplierRepository.findById(1L)).thenReturn(Optional.of(existing(1L, CjSupplier.NAME, true)));

        assertThatThrownBy(() -> service.update(1L, req("CJ Global")))
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATE);
        verify(supplierRepository, never()).saveAndFlush(any());
    }

    @Test
    void update_notFound_404() {
        when(supplierRepository.findById(anyLong())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(99L, req("Kho A")))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    // ---------- #57, #58 ----------

    @Test
    void deactivate_cj_400InvalidState_staysActive() {
        Supplier cj = existing(1L, CjSupplier.NAME, true);
        when(supplierRepository.findById(1L)).thenReturn(Optional.of(cj));

        assertThatThrownBy(() -> service.deactivate(1L))
                .extracting("errorCode", "message")
                .containsExactly(ErrorCode.INVALID_STATE, AdminSupplierService.CJ_CANNOT_DEACTIVATE);
        assertThat(cj.getActive()).isTrue();
        verify(supplierRepository, never()).saveAndFlush(any());
    }

    @Test
    void deactivate_thenActivate_normalSupplier_idempotent() {
        Supplier s = existing(3L, "Kho A", true);
        when(supplierRepository.findById(3L)).thenReturn(Optional.of(s));

        assertThat(service.deactivate(3L).active()).isFalse();
        assertThat(service.deactivate(3L).active()).isFalse();   // gọi lặp lại vẫn 200
        assertThat(service.activate(3L).active()).isTrue();
        assertThat(service.activate(3L).active()).isTrue();
    }

    @Test
    void activate_notFound_404() {
        when(supplierRepository.findById(anyLong())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.activate(99L)).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    // ---------- #53 ----------

    @Test
    void findAll_passesFilters_escapesLike_andCountsAllLinks() {
        when(supplierRepository.search(eq(false), eq("%50!%%"))).thenReturn(List.of(existing(3L, "Kho 50%", false)));
        when(psRepository.countLinksPerSupplier()).thenReturn(List.of(new Count(3L, 12L)));

        List<SupplierSummaryResponse> res = service.findAll(false, "50%");

        assertThat(res).singleElement().satisfies(s -> {
            assertThat(s.linkedProductCount()).isEqualTo(12L);
            assertThat(s.productCount()).isNull();
        });
    }

    @Test
    void findAll_noFilters_nullPattern() {
        when(supplierRepository.search(isNull(), isNull())).thenReturn(List.of());

        assertThat(service.findAll(null, "  ")).isEmpty();
        verify(supplierRepository).search(null, null);
    }
}
