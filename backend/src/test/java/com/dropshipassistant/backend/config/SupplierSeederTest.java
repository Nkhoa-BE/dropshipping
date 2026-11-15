package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * V2.7: SupplierSeeder tạo "CJ Dropshipping" một lần kèm thông tin tham khảo (danh mục thật của Kho), bổ sung
 * khi CJ đã có mà productCategories trống, và KHÔNG ghi đè dữ liệu Admin đã nhập.
 */
class SupplierSeederTest {

    private static final List<String> CATALOG_CATEGORIES =
            List.of("Bông tai", "Bộ trang sức", "Dây chuyền & mặt dây", "Nhẫn", "Vòng tay");
    private static final String SUPPLY = "Nền tảng dropshipping, giao hàng trực tiếp đến khách (thông tin tham khảo)";

    private SupplierRepository repo;
    private CatalogProductRepository catalogRepo;
    private SupplierSeeder seeder;

    @BeforeEach
    void setUp() {
        repo = mock(SupplierRepository.class);
        catalogRepo = mock(CatalogProductRepository.class);
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_CATEGORIES);
        seeder = new SupplierSeeder(repo, catalogRepo, JsonMapper.builder().build());
    }

    @Test
    void createsCjOnce_withReferenceInfo_restartDoesNotDuplicate() {
        List<Supplier> table = new ArrayList<>();
        // Bảng giả: findByName đọc đúng những gì seeder đã lưu ở lần chạy trước
        when(repo.findByName("CJ Dropshipping"))
                .thenAnswer(inv -> table.stream().filter(s -> s.getName().equals("CJ Dropshipping")).findFirst());
        when(repo.save(any(Supplier.class))).thenAnswer(inv -> {
            Supplier s = inv.getArgument(0);
            if (!table.contains(s)) {
                table.add(s);
            }
            return s;
        });

        seeder.run(null);   // lần khởi động đầu
        seeder.run(null);   // khởi động lại: CJ đã có danh mục → không đụng

        verify(repo, times(1)).save(any());
        assertThat(table).hasSize(1);
        Supplier cj = table.get(0);
        assertThat(cj.getName()).isEqualTo("CJ Dropshipping");
        assertThat(cj.getLink()).isEqualTo("https://cjdropshipping.com");
        assertThat(cj.getActive()).isTrue();
        assertThat(cj.getProductCategories())
                .isEqualTo("[\"Bông tai\",\"Bộ trang sức\",\"Dây chuyền & mặt dây\",\"Nhẫn\",\"Vòng tay\"]");
        assertThat(cj.getPaymentMethods()).isEqualTo("[\"BANK_TRANSFER\"]");
        assertThat(cj.getSupplyCapacity()).isEqualTo(SUPPLY);
        // Không tự đặt thông tin không có nguồn thật
        assertThat(cj.getLeadTimeDays()).isNull();
        assertThat(cj.getMoq()).isNull();
        assertThat(cj.getBankAccountNumber()).isNull();
        assertThat(cj.getContactName()).isNull();
    }

    @Test
    void existingCj_emptyCategories_fillsOnlyNullFields_keepsAdminData() {
        // CJ cũ sau migration: chỉ có link do người bán nhập; Admin đã nhập số điện thoại, MOQ, năng lực riêng
        Supplier cj = Supplier.builder().id(1L).name("CJ Dropshipping").active(true)
                .link("https://cjdropshipping.com/vn").phone("0901234567").moq(5)
                .supplyCapacity("Kho Việt Nam, giao 2–4 ngày").productCategories("[]").build();
        when(repo.findByName("CJ Dropshipping")).thenReturn(Optional.of(cj));

        seeder.run(null);

        verify(repo).save(cj);
        assertThat(cj.getProductCategories()).contains("Nhẫn", "Vòng tay");
        assertThat(cj.getPaymentMethods()).isEqualTo("[\"BANK_TRANSFER\"]");
        // Không ghi đè
        assertThat(cj.getLink()).isEqualTo("https://cjdropshipping.com/vn");
        assertThat(cj.getSupplyCapacity()).isEqualTo("Kho Việt Nam, giao 2–4 ngày");
        assertThat(cj.getPhone()).isEqualTo("0901234567");
        assertThat(cj.getMoq()).isEqualTo(5);
    }

    @Test
    void existingCj_adminEnteredCategories_notTouchedAtAll() {
        Supplier cj = Supplier.builder().id(1L).name("CJ Dropshipping").active(true)
                .productCategories("[\"Phụ kiện\"]").build();
        when(repo.findByName("CJ Dropshipping")).thenReturn(Optional.of(cj));

        seeder.run(null);

        verify(repo, never()).save(any());
        assertThat(cj.getProductCategories()).isEqualTo("[\"Phụ kiện\"]");
        assertThat(cj.getPaymentMethods()).isNull();
        assertThat(cj.getSupplyCapacity()).isNull();
        assertThat(cj.getLink()).isNull();
    }

    @Test
    void catalogEmpty_createsCjWithoutCategories_retriedNextStartup() {
        when(catalogRepo.findDistinctCategories()).thenReturn(List.of());
        when(repo.findByName("CJ Dropshipping")).thenReturn(Optional.empty());

        seeder.run(null);

        ArgumentCaptor<Supplier> saved = ArgumentCaptor.forClass(Supplier.class);
        verify(repo).save(saved.capture());
        assertThat(saved.getValue().getProductCategories()).isNull();   // lần sau Kho có dữ liệu sẽ điền
        assertThat(saved.getValue().getSupplyCapacity()).isEqualTo(SUPPLY);
    }

    @Test
    void isEmptyJsonArray_handlesMysqlFormatting() {
        assertThat(SupplierSeeder.isEmptyJsonArray(null)).isTrue();
        assertThat(SupplierSeeder.isEmptyJsonArray("[]")).isTrue();
        assertThat(SupplierSeeder.isEmptyJsonArray("[ ]")).isTrue();
        assertThat(SupplierSeeder.isEmptyJsonArray("[\"Nhẫn\"]")).isFalse();
    }
}
