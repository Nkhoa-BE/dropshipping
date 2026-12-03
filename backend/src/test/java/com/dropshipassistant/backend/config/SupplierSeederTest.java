package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;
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
 * V2.12 dòng 5, F.11 (c): bật app.catalog.sync-on-startup thì thêm danh mục mới của Kho vào productCategories của CJ.
 */
class SupplierSeederTest {

    private static final List<String> CATALOG_CATEGORIES =
            List.of("Bông tai", "Bộ trang sức", "Dây chuyền & mặt dây", "Nhẫn", "Vòng tay");
    /** Kho V2.12: 15 tên, theo thứ tự findDistinctCategories (ORDER BY category của MySQL). */
    private static final List<String> CATALOG_V212 = List.of(
            "Bông tai", "Bộ trang sức", "Dây chuyền & mặt dây", "Điện tử nhỏ", "Đồ chơi trẻ em", "Đồ gia dụng nhà bếp",
            "Đồ gia đình", "Mỹ phẩm và chăm sóc da", "Nhẫn", "Thể thao và dã ngoại", "Thời trang nam", "Thời trang nữ",
            "Thú cưng", "Văn phòng phẩm", "Vòng tay");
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

    private void syncOn() {
        ReflectionTestUtils.setField(seeder, "syncOnStartup", true);
    }

    private Supplier cjWith(String categoriesJson) {
        Supplier cj = Supplier.builder().id(1L).name("CJ Dropshipping").active(true).link("https://cjdropshipping.com/vn")
                .moq(5).productCategories(categoriesJson).build();
        when(repo.findByName("CJ Dropshipping")).thenReturn(Optional.of(cj));
        return cj;
    }

    /** CSDL cũ: CJ có 5 tên trang sức; Kho đồng bộ lên 15 tên → thêm 10 tên ngành vào cuối, theo thứ tự tên. */
    @Test
    void syncOn_addsNewCatalogCategoriesAtEnd_sortedByName_keepsOtherFields() {
        syncOn();
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_V212);
        Supplier cj = cjWith("[\"Bông tai\",\"Bộ trang sức\",\"Dây chuyền & mặt dây\",\"Nhẫn\",\"Vòng tay\"]");

        seeder.run(null);

        verify(repo).save(cj);
        assertThat(cj.getProductCategories()).isEqualTo("[\"Bông tai\",\"Bộ trang sức\",\"Dây chuyền & mặt dây\","
                + "\"Nhẫn\",\"Vòng tay\",\"Điện tử nhỏ\",\"Đồ chơi trẻ em\",\"Đồ gia đình\",\"Đồ gia dụng nhà bếp\","
                + "\"Mỹ phẩm và chăm sóc da\",\"Thể thao và dã ngoại\",\"Thời trang nam\",\"Thời trang nữ\","
                + "\"Thú cưng\",\"Văn phòng phẩm\"]");
        assertThat(cj.getLink()).isEqualTo("https://cjdropshipping.com/vn");
        assertThat(cj.getMoq()).isEqualTo(5);
        assertThat(cj.getPaymentMethods()).isNull();   // chỉ đụng productCategories
    }

    /** Tên Admin nhập giữ nguyên thứ tự và cách viết; tên chỉ khác hoa thường/dấu coi là đã có. */
    @Test
    void syncOn_keepsAdminNames_matchesIgnoringCaseAndAccents() {
        syncOn();
        when(catalogRepo.findDistinctCategories()).thenReturn(List.of("Nhẫn", "Thú cưng", "Đồ gia đình", "Vòng tay"));
        Supplier cj = cjWith("[\"Phụ kiện\",\"NHAN\",\"do gia dinh\"]");

        seeder.run(null);

        assertThat(cj.getProductCategories()).isEqualTo("[\"Phụ kiện\",\"NHAN\",\"do gia dinh\",\"Thú cưng\",\"Vòng tay\"]");
    }

    @Test
    void syncOn_runTwice_secondRunChangesNothing() {
        syncOn();
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_V212);
        Supplier cj = cjWith("[\"Nhẫn\"]");

        seeder.run(null);
        String afterFirst = cj.getProductCategories();
        seeder.run(null);

        verify(repo, times(1)).save(any());
        assertThat(cj.getProductCategories()).isEqualTo(afterFirst);
        assertThat(afterFirst).contains("Thú cưng", "Vòng tay");
    }

    /**
     * A.5: tối đa 20 phần tử. 8 tên Admin + 15 tên Kho → thêm 12 tên đầu theo thứ tự khóa so khớp ("bo trang suc"
     * đứng trước "bong tai"), 3 tên cuối (Thú cưng, Văn phòng phẩm, Vòng tay) chỉ log WARN.
     */
    @Test
    void syncOn_respectsTwentyItemLimit() {
        syncOn();
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_V212);
        Supplier cj = cjWith("[\"A1\",\"A2\",\"A3\",\"A4\",\"A5\",\"A6\",\"A7\",\"A8\"]");

        seeder.run(null);

        assertThat(cj.getProductCategories().split("\",\"")).hasSize(20);
        assertThat(cj.getProductCategories()).startsWith("[\"A1\",").contains("\"A8\",\"Bộ trang sức\",\"Bông tai\"")
                .doesNotContain("Thú cưng", "Văn phòng phẩm", "Vòng tay");
    }

    @Test
    void syncOn_invalidJson_skipsWithoutOverwriting() {
        syncOn();
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_V212);
        Supplier cj = cjWith("không phải JSON");

        seeder.run(null);

        verify(repo, never()).save(any());
        assertThat(cj.getProductCategories()).isEqualTo("không phải JSON");
    }

    /** Cờ tắt: giữ hành vi V2.7, CJ đã có danh mục thì không thêm tên mới dù Kho có thêm danh mục. */
    @Test
    void syncOff_existingCategories_unchangedEvenWhenCatalogHasMore() {
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_V212);
        Supplier cj = cjWith("[\"Nhẫn\"]");

        seeder.run(null);

        verify(repo, never()).save(any());
        assertThat(cj.getProductCategories()).isEqualTo("[\"Nhẫn\"]");
    }

    /** Cờ bật mà CJ chưa có danh mục: vẫn đi đường V2.7 (điền cả danh sách của Kho). */
    @Test
    void syncOn_emptyCategories_fillsLikeV27() {
        syncOn();
        when(catalogRepo.findDistinctCategories()).thenReturn(CATALOG_V212);
        Supplier cj = cjWith("[]");

        seeder.run(null);

        verify(repo, times(1)).save(cj);
        assertThat(cj.getProductCategories()).isEqualTo(JsonMapper.builder().build().writeValueAsString(CATALOG_V212));
        assertThat(cj.getPaymentMethods()).isEqualTo("[\"BANK_TRANSFER\"]");
    }

    @Test
    void matchKey_ignoresCaseAccentsAndD() {
        assertThat(SupplierSeeder.matchKey(" Đồ gia đình ")).isEqualTo("do gia dinh");
        assertThat(SupplierSeeder.matchKey("NHẪN")).isEqualTo(SupplierSeeder.matchKey("nhan"));
    }

    @Test
    void isEmptyJsonArray_handlesMysqlFormatting() {
        assertThat(SupplierSeeder.isEmptyJsonArray(null)).isTrue();
        assertThat(SupplierSeeder.isEmptyJsonArray("[]")).isTrue();
        assertThat(SupplierSeeder.isEmptyJsonArray("[ ]")).isTrue();
        assertThat(SupplierSeeder.isEmptyJsonArray("[\"Nhẫn\"]")).isFalse();
    }
}
