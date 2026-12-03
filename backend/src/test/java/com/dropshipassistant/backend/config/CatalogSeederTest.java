package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.dto.catalog.CatalogSeedItem;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.service.CatalogPricing;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

/** Kiểm tra các điều kiện từ chối cả file của A.12, file seed đi kèm mã nguồn và đồng bộ khi bật cờ (V2.10). */
class CatalogSeederTest {

    private static final CatalogPricing PRICING = new CatalogPricing(new BigDecimal("26050"), "2026-10-22");

    private static CatalogSeedItem ok(String pid) {
        return new CatalogSeedItem(pid, "Ring " + pid, "Mô tả", "Nhẫn", new BigDecimal("0.835"),
                new BigDecimal("11.88"), 4, new BigDecimal("61.255"), new BigDecimal("70.1"),
                "https://cf.cjdropshipping.com/quick/product/" + pid + ".jpg");
    }

    @Test
    void validFile_buildsEntities_roundedHalfUpTo2Decimals() {
        List<CatalogProduct> products = CatalogSeeder.toEntities(List.of(ok("2609160737371634001")), PRICING);

        assertThat(products).hasSize(1);
        CatalogProduct p = products.get(0);
        assertThat(p.getReferenceId()).isEqualTo("2609160737371634001");
        assertThat(p.getSourceCostUsd()).isEqualTo(new BigDecimal("0.84"));
        assertThat(p.getOverallScore()).isEqualTo(new BigDecimal("61.26"));
        assertThat(p.getCompetitivenessScore()).isEqualTo(new BigDecimal("70.10"));
        assertThat(p.getImageUrl()).isEqualTo("https://cf.cjdropshipping.com/quick/product/2609160737371634001.jpg");
    }

    @Test
    void badPid_emptyNonDigitDuplicate_allReportedTogether() {
        List<CatalogSeedItem> items = List.of(ok(" "), ok("26091607E18"), ok("123"), ok("123"));

        assertThatThrownBy(() -> CatalogSeeder.toEntities(items, PRICING))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Dòng 1")
                .hasMessageContaining("referenceId rỗng")
                .hasMessageContaining("Dòng 2")
                .hasMessageContaining("không phải chuỗi chữ số")
                .hasMessageContaining("Dòng 4 (123): referenceId bị trùng");
    }

    /** V2.5 dòng 11: pid CJ thật thường kết thúc bằng 00 (48/49 sản phẩm của Duy) nên không còn bị từ chối. */
    @Test
    void pidsEndingWith00_areAccepted() {
        List<CatalogSeedItem> items = List.of(ok("2609160737371634000"), ok("2609160733381612100"),
                ok("2609180922371624901"));

        assertThat(CatalogSeeder.toEntities(items, PRICING)).hasSize(3);
    }

    @Test
    void imageUrl_mustBeHttps_butIsOptional() {
        CatalogSeedItem http = new CatalogSeedItem("21", "A", null, "Nhẫn", BigDecimal.ONE, BigDecimal.TEN, 1,
                BigDecimal.TEN, BigDecimal.TEN, "http://cf.cjdropshipping.com/a.jpg");
        CatalogSeedItem none = new CatalogSeedItem("22", "B", null, "Nhẫn", BigDecimal.ONE, BigDecimal.TEN, 1,
                BigDecimal.TEN, BigDecimal.TEN, "  ");

        assertThatThrownBy(() -> CatalogSeeder.toEntities(List.of(http, none), PRICING))
                .hasMessageContaining("Dòng 1 (21): imageUrl phải là liên kết https://")
                .hasMessageNotContaining("Dòng 2");
        assertThat(CatalogSeeder.toEntities(List.of(none), PRICING).get(0).getImageUrl()).isNull();
    }

    @Test
    void badCategoryScorePriceAndPriceConvertingToZero_rejected() {
        List<CatalogSeedItem> items = new ArrayList<>();
        items.add(new CatalogSeedItem("11", "A", null, "Rings", new BigDecimal("1"), new BigDecimal("2"), 1,
                new BigDecimal("50"), new BigDecimal("50"), null));
        items.add(new CatalogSeedItem("12", "B", null, "Nhẫn", new BigDecimal("1"), new BigDecimal("2"), 1,
                new BigDecimal("100.01"), new BigDecimal("-1"), null));
        items.add(new CatalogSeedItem("13", "C", null, "Nhẫn", BigDecimal.ZERO, null, 1,
                new BigDecimal("50"), new BigDecimal("50"), null));
        // 0,01 USD × 26.050 = 260,5 ₫ → làm tròn đến 1.000 ₫ thành 0
        items.add(new CatalogSeedItem("14", "D", null, "Nhẫn", new BigDecimal("0.01"), new BigDecimal("2"), 1,
                new BigDecimal("50"), new BigDecimal("50"), null));

        assertThatThrownBy(() -> CatalogSeeder.toEntities(items, PRICING))
                .hasMessageContaining("category 'Rings' không thuộc 15 danh mục")
                .hasMessageContaining("overallScore thiếu hoặc ngoài 0–100: 100.01")
                .hasMessageContaining("competitivenessScore thiếu hoặc ngoài 0–100: -1")
                .hasMessageContaining("Dòng 3 (13): sourceCostUsd thiếu hoặc ≤ 0")
                .hasMessageContaining("suggestedPriceUsd thiếu hoặc ≤ 0: null")
                .hasMessageContaining("Dòng 4 (14): sourceCostUsd = 0.01 USD quy đổi thành 0 ₫");
    }

    private static CatalogSeedItem withCategory(String pid, String category) {
        return new CatalogSeedItem(pid, "Item " + pid, "Mô tả", category, new BigDecimal("0.835"),
                new BigDecimal("11.88"), 4, new BigDecimal("50"), new BigDecimal("50"), null);
    }

    /** V2.12 dòng 2: 15 tên F.8 (5 trang sức + 10 ngành) đều hợp lệ. */
    @Test
    void allFifteenCategories_areAccepted() {
        assertThat(CatalogCategories.ALL).hasSize(15).doesNotHaveDuplicates();
        List<CatalogSeedItem> items = new ArrayList<>();
        for (int i = 0; i < CatalogCategories.ALL.size(); i++) {
            items.add(withCategory(String.valueOf(100 + i), CatalogCategories.ALL.get(i)));
        }

        assertThat(CatalogSeeder.toEntities(items, PRICING)).extracting(CatalogProduct::getCategory)
                .containsExactlyElementsOf(CatalogCategories.ALL);
    }

    /** Tên ngoài 15 tên (kể cả tên nhóm "Trang sức" của giao diện, hay sai chính tả/hoa thường) → từ chối cả file. */
    @Test
    void categoryOutsideFifteen_rejectsWholeFile() {
        List<CatalogSeedItem> items = List.of(withCategory("1", "Thú cưng"), withCategory("2", "Trang sức"),
                withCategory("3", "thú cưng"), withCategory("4", "Đồ gia dụng"));

        assertThatThrownBy(() -> CatalogSeeder.toEntities(items, PRICING))
                .hasMessageNotContaining("Dòng 1")
                .hasMessageContaining("Dòng 2 (2): category 'Trang sức' không thuộc 15 danh mục")
                .hasMessageContaining("Dòng 3 (3): category 'thú cưng'")
                .hasMessageContaining("Dòng 4 (4): category 'Đồ gia dụng'");
    }

    // ------------------------------------------------------------ run(): nạp lần đầu, bỏ qua, đồng bộ (V2.10)

    @TempDir
    Path tempDir;

    private final CatalogProductRepository repo = mock(CatalogProductRepository.class);
    private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
    private final TransactionStatus txStatus = mock(TransactionStatus.class);

    private CatalogSeeder seeder(String seedFile, boolean sync) {
        when(txManager.getTransaction(any())).thenReturn(txStatus);
        CatalogSeeder s = new CatalogSeeder(repo, PRICING, JsonMapper.builder().build(), new DefaultResourceLoader(),
                txManager);
        ReflectionTestUtils.setField(s, "seedFile", seedFile);
        ReflectionTestUtils.setField(s, "syncOnStartup", sync);
        return s;
    }

    /** Ghi danh sách sản phẩm ra file JSON tạm, trả về đường dẫn dạng file: cho ResourceLoader. */
    private String seedFile(CatalogSeedItem... items) throws IOException {
        Path file = tempDir.resolve("catalog-" + System.nanoTime() + ".json");
        Files.writeString(file, JsonMapper.builder().build().writeValueAsString(List.of(items)));
        return file.toUri().toString();
    }

    private static CatalogSeedItem item(String pid, String overall, String competitiveness) {
        return new CatalogSeedItem(pid, "Ring " + pid, "Mô tả", "Nhẫn", new BigDecimal("0.835"),
                new BigDecimal("11.88"), 4, new BigDecimal(overall), new BigDecimal(competitiveness),
                "https://cf.cjdropshipping.com/quick/product/" + pid + ".jpg");
    }

    /** Dòng đang có trong bảng: đã có id, createdAt, dữ liệu giống lần nạp trước. */
    private static CatalogProduct row(long id, String pid, String overall, String competitiveness) {
        return CatalogProduct.builder().id(id).referenceId(pid).name("Ring " + pid).description("Mô tả")
                .category("Nhẫn").sourceCostUsd(new BigDecimal("0.84")).suggestedPriceUsd(new BigDecimal("11.88"))
                .listedNum(4).overallScore(new BigDecimal(overall)).competitivenessScore(new BigDecimal(competitiveness))
                .imageUrl("https://cf.cjdropshipping.com/quick/product/" + pid + ".jpg")
                .createdAt(LocalDateTime.of(2026, 10, 30, 10, 0)).build();
    }

    @SuppressWarnings("unchecked")
    private List<CatalogProduct> savedOnce() {
        ArgumentCaptor<List<CatalogProduct>> saved = ArgumentCaptor.forClass(List.class);
        verify(repo).saveAll(saved.capture());
        return saved.getValue();
    }

    @Test
    void run_tableNotEmpty_syncOff_skips() throws IOException {
        when(repo.count()).thenReturn(49L);

        seeder(seedFile(item("1", "50", "50")), false).run(null);

        verify(repo).count();
        verifyNoMoreInteractions(repo);
        verifyNoInteractions(txManager);
    }

    @Test
    void run_invalidFile_savesNothing_andDoesNotStopStartup() {
        seeder("classpath:seed/khong-ton-tai.json", false).run(null);

        verify(repo, never()).saveAll(any());
    }

    /**
     * File seed của AI Service đi kèm mã nguồn (V2.12, commit cbdf522: 132 sản phẩm, 15 danh mục, đủ tên và mô tả
     * tiếng Việt) phải qua được mọi kiểm tra trên.
     */
    @Test
    void bundledSeedFile_isValid() {
        seeder("classpath:seed/catalog_products.json", false).run(null);

        List<CatalogProduct> saved = savedOnce();
        assertThat(saved).hasSize(132)
                .allSatisfy(c -> {
                    assertThat(c.getImageUrl()).startsWith("https://");
                    assertThat(c.getNameVi()).isNotBlank();
                    assertThat(c.getDescriptionVi()).isNotBlank();
                });
        assertThat(saved).extracting(CatalogProduct::getCategory).containsOnlyElementsOf(CatalogCategories.ALL)
                .containsAll(CatalogCategories.ALL);
        assertThat(saved.stream().filter(c -> CatalogCategories.JEWELRY.contains(c.getCategory()))).hasSize(49);
        verify(txManager).commit(txStatus);
    }

    /** Bảng trống thì luôn nạp cả file, kể cả khi bật cờ đồng bộ. */
    @Test
    void emptyTable_syncOn_loadsWholeFile() throws IOException {
        when(repo.count()).thenReturn(0L);

        seeder(seedFile(item("1", "50", "50"), item("2", "30", "40")), true).run(null);

        assertThat(savedOnce()).extracting(CatalogProduct::getReferenceId).containsExactly("1", "2");
        verify(repo, never()).findAll();
    }

    @Test
    void sync_updatesChangedFields_keepsIdReferenceIdAndCreatedAt() throws IOException {
        CatalogProduct existing = row(7, "1", "61.26", "70.10");
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));

        seeder(seedFile(item("1", "45.674", "52.3")), true).run(null);

        assertThat(savedOnce()).containsExactly(existing);
        assertThat(existing.getId()).isEqualTo(7L);
        assertThat(existing.getReferenceId()).isEqualTo("1");
        assertThat(existing.getCreatedAt()).isEqualTo(LocalDateTime.of(2026, 10, 30, 10, 0));
        assertThat(existing.getOverallScore()).isEqualTo(new BigDecimal("45.67"));
        assertThat(existing.getCompetitivenessScore()).isEqualTo(new BigDecimal("52.30"));
        assertThat(existing.getName()).isEqualTo("Ring 1");
        verify(txManager).commit(txStatus);
    }

    @Test
    void sync_addsReferenceIdMissingFromTable() throws IOException {
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(row(7, "1", "61.26", "70.10")));

        seeder(seedFile(item("1", "61.26", "70.1"), item("2", "30", "40")), true).run(null);

        List<CatalogProduct> saved = savedOnce();
        assertThat(saved).hasSize(1);
        assertThat(saved.get(0).getReferenceId()).isEqualTo("2");
        assertThat(saved.get(0).getId()).isNull();
    }

    /** Phương án 1A: dòng không còn trong file giữ nguyên, không xóa, không sửa. */
    @Test
    void sync_rowNotInFile_isKept_notDeleted() throws IOException {
        CatalogProduct gone = row(8, "3", "20.00", "30.00");
        when(repo.count()).thenReturn(2L);
        when(repo.findAll()).thenReturn(List.of(row(7, "1", "61.26", "70.10"), gone));

        seeder(seedFile(item("1", "61.26", "70.10")), true).run(null);

        verify(repo).count();
        verify(repo).findAll();
        verifyNoMoreInteractions(repo);
        assertThat(gone.getOverallScore()).isEqualTo(new BigDecimal("20.00"));
    }

    @Test
    void sync_runTwiceWithSameFile_secondRunChangesNothing() throws IOException {
        CatalogProduct existing = row(7, "1", "61.26", "70.10");
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));
        String file = seedFile(item("1", "45.67", "52.30"));

        seeder(file, true).run(null);
        seeder(file, true).run(null);

        verify(repo, times(2)).findAll();
        verify(repo, times(1)).saveAll(any());
        assertThat(existing.getOverallScore()).isEqualTo(new BigDecimal("45.67"));
    }

    @Test
    void sync_invalidFile_changesNothing() throws IOException {
        CatalogProduct existing = row(7, "1", "61.26", "70.10");
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));
        CatalogSeedItem bad = new CatalogSeedItem("2", "B", null, "Rings", BigDecimal.ONE, BigDecimal.TEN, 1,
                BigDecimal.TEN, BigDecimal.TEN, null);

        seeder(seedFile(item("1", "45.67", "52.30"), bad), true).run(null);

        verify(repo).count();
        verifyNoMoreInteractions(repo);
        verifyNoInteractions(txManager);
        assertThat(existing.getOverallScore()).isEqualTo(new BigDecimal("61.26"));
    }

    /** Lỗi CSDL giữa chừng: hoàn tác cả transaction, không commit, ứng dụng vẫn khởi động (không ném lỗi ra ngoài). */
    @Test
    void sync_dbErrorWhileSaving_rollsBack_andDoesNotStopStartup() throws IOException {
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(row(7, "1", "61.26", "70.10")));
        when(repo.saveAll(any())).thenThrow(new IllegalStateException("mất kết nối"));

        seeder(seedFile(item("1", "45.67", "52.30"), item("2", "30", "40")), true).run(null);

        verify(txManager).rollback(txStatus);
        verify(txManager, never()).commit(any());
    }

    @Test
    void syncFrom_sameValueDifferentScale_isNoChange_andOtherReferenceIdRejected() {
        CatalogProduct existing = row(7, "1", "61.2", "70.1");

        assertThat(existing.syncFrom(row(0, "1", "61.20", "70.10"))).isEmpty();
        assertThat(existing.syncFrom(row(0, "1", "61.21", "70.10"))).containsExactly("overallScore");
        assertThatThrownBy(() -> existing.syncFrom(row(0, "2", "61.21", "70.10")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    // ------------------------------------------------------------ V2.11 dòng 4: nameVi, descriptionVi

    private static CatalogSeedItem vi(String pid, String nameVi, String descriptionVi) {
        return new CatalogSeedItem(pid, "Ring " + pid, "Mô tả", "Nhẫn", new BigDecimal("0.835"),
                new BigDecimal("11.88"), 4, new BigDecimal("50"), new BigDecimal("50"),
                "https://cf.cjdropshipping.com/quick/product/" + pid + ".jpg", nameVi, descriptionVi);
    }

    @Test
    void vietnameseFields_valid_areTrimmedAndSaved_nullStaysNull() {
        List<CatalogProduct> products = CatalogSeeder.toEntities(List.of(
                vi("1", "  Nhẫn bạc đính đá  ", "\tMô tả tiếng Việt\n"),
                vi("2", "Nhẫn vàng", null),
                ok("3")), PRICING);

        assertThat(products).extracting(CatalogProduct::getNameVi).containsExactly("Nhẫn bạc đính đá", "Nhẫn vàng", null);
        assertThat(products).extracting(CatalogProduct::getDescriptionVi)
                .containsExactly("Mô tả tiếng Việt", null, null);
        assertThat(products.get(0).getName()).isEqualTo("Ring 1");
    }

    /** Thiếu hẳn khóa trong file JSON (seed hiện tại) vẫn hợp lệ, cột nhận NULL. */
    @Test
    void vietnameseKeysMissingInJson_isValid() throws IOException {
        Path file = tempDir.resolve("no-vi.json");
        Files.writeString(file, """
                [{"referenceId":"1","name":"Ring 1","description":"Mô tả","category":"Nhẫn","sourceCostUsd":0.84,
                  "suggestedPriceUsd":11.88,"listedNum":4,"overallScore":50,"competitivenessScore":50,
                  "imageUrl":"https://cf.cjdropshipping.com/1.jpg"}]""");
        when(repo.count()).thenReturn(0L);

        seeder(file.toUri().toString(), false).run(null);

        assertThat(savedOnce()).singleElement().satisfies(c -> {
            assertThat(c.getNameVi()).isNull();
            assertThat(c.getDescriptionVi()).isNull();
        });
    }

    @Test
    void vietnameseFields_emptyOrBlank_tooLong_rejectWholeFile() {
        List<CatalogSeedItem> items = List.of(
                vi("1", "", null),
                vi("2", null, "   "),
                vi("3", "x".repeat(256), null),
                vi("4", null, "x".repeat(5001)),
                ok("5"));

        assertThatThrownBy(() -> CatalogSeeder.toEntities(items, PRICING))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Dòng 1 (1): nameVi có mặt nhưng rỗng")
                .hasMessageContaining("Dòng 2 (2): descriptionVi có mặt nhưng rỗng")
                .hasMessageContaining("Dòng 3 (3): nameVi quá 255 ký tự")
                .hasMessageContaining("Dòng 4 (4): descriptionVi quá 5000 ký tự")
                .hasMessageNotContaining("Dòng 5");
    }

    /** Giới hạn tính sau khi cắt khoảng trắng: đúng 255 / 5000 ký tự (kèm khoảng trắng hai đầu) vẫn hợp lệ. */
    @Test
    void vietnameseFields_atLimitAfterTrim_areValid() {
        List<CatalogProduct> products = CatalogSeeder.toEntities(
                List.of(vi("1", " " + "x".repeat(255) + " ", " " + "y".repeat(5000) + " ")), PRICING);

        assertThat(products.get(0).getNameVi()).hasSize(255);
        assertThat(products.get(0).getDescriptionVi()).hasSize(5000);
    }

    @Test
    void run_invalidVietnameseField_withSyncOn_changesNothing() throws IOException {
        CatalogProduct existing = row(7, "1", "61.26", "70.10");
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));

        seeder(seedFile(vi("1", "Nhẫn mới", null), vi("2", " ", null)), true).run(null);

        verify(repo, never()).saveAll(any());
        assertThat(existing.getNameVi()).isNull();
        verifyNoInteractions(txManager);
    }

    /** Đồng bộ cập nhật cả hai cột; file thiếu khóa hoặc null thì ghi NULL; chạy lại cùng file không đổi gì. */
    @Test
    void sync_updatesVietnameseFields_writesNullWhenMissing_secondRunNoChange() throws IOException {
        CatalogProduct existing = CatalogProduct.builder().id(7L).referenceId("1").name("Ring 1").description("Mô tả")
                .nameVi("Tên cũ").descriptionVi("Mô tả cũ").category("Nhẫn")
                .sourceCostUsd(new BigDecimal("0.84")).suggestedPriceUsd(new BigDecimal("11.88")).listedNum(4)
                .overallScore(new BigDecimal("50.00")).competitivenessScore(new BigDecimal("50.00"))
                .imageUrl("https://cf.cjdropshipping.com/quick/product/1.jpg").build();
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));
        String file = seedFile(vi("1", " Nhẫn bạc ", null));

        seeder(file, true).run(null);
        assertThat(existing.getNameVi()).isEqualTo("Nhẫn bạc");
        assertThat(existing.getDescriptionVi()).isNull();
        assertThat(existing.getId()).isEqualTo(7L);

        seeder(file, true).run(null);
        verify(repo, times(1)).saveAll(any());
    }

    @Test
    void syncFrom_reportsVietnameseFieldNames() {
        CatalogProduct existing = row(7, "1", "61.26", "70.10");
        CatalogProduct seed = CatalogSeeder.toEntities(List.of(vi("1", "Nhẫn", "Mô tả Việt")), PRICING).get(0);

        assertThat(existing.syncFrom(seed)).contains("nameVi", "descriptionVi");
    }
}
