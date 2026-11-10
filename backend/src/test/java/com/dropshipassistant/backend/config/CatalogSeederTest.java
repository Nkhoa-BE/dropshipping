package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.dto.catalog.CatalogSeedItem;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.service.CatalogPricing;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Kiểm tra các điều kiện từ chối cả file của A.12 và file seed tạm đi kèm mã nguồn. */
class CatalogSeederTest {

    private static final CatalogPricing PRICING = new CatalogPricing(new BigDecimal("26050"), "2026-10-22");

    private static CatalogSeedItem ok(String pid) {
        return new CatalogSeedItem(pid, "Ring " + pid, "Mô tả", "Nhẫn", new BigDecimal("0.835"),
                new BigDecimal("11.88"), 4, new BigDecimal("61.255"), new BigDecimal("70.1"));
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

    @Test
    void mostPidsEndWith00_rejectedAsRounded() {
        List<CatalogSeedItem> items = List.of(ok("2609160737371634000"), ok("2609160733381612100"),
                ok("2609160720161633601"));

        assertThatThrownBy(() -> CatalogSeeder.toEntities(items, PRICING))
                .hasMessageContaining("2/3")
                .hasMessageContaining("pid có dấu hiệu bị làm tròn");
    }

    @Test
    void minorityEndingWith00_isAccepted() {
        List<CatalogSeedItem> items = List.of(ok("2609160737371634000"), ok("2609160733381612101"),
                ok("2609160720161633602"));

        assertThat(CatalogSeeder.toEntities(items, PRICING)).hasSize(3);
    }

    @Test
    void badCategoryScorePriceAndPriceConvertingToZero_rejected() {
        List<CatalogSeedItem> items = new ArrayList<>();
        items.add(new CatalogSeedItem("11", "A", null, "Rings", new BigDecimal("1"), new BigDecimal("2"), 1,
                new BigDecimal("50"), new BigDecimal("50")));
        items.add(new CatalogSeedItem("12", "B", null, "Nhẫn", new BigDecimal("1"), new BigDecimal("2"), 1,
                new BigDecimal("100.01"), new BigDecimal("-1")));
        items.add(new CatalogSeedItem("13", "C", null, "Nhẫn", BigDecimal.ZERO, null, 1,
                new BigDecimal("50"), new BigDecimal("50")));
        // 0,01 USD × 26.050 = 260,5 ₫ → làm tròn đến 1.000 ₫ thành 0
        items.add(new CatalogSeedItem("14", "D", null, "Nhẫn", new BigDecimal("0.01"), new BigDecimal("2"), 1,
                new BigDecimal("50"), new BigDecimal("50")));

        assertThatThrownBy(() -> CatalogSeeder.toEntities(items, PRICING))
                .hasMessageContaining("category 'Rings' không thuộc 5 danh mục")
                .hasMessageContaining("overallScore thiếu hoặc ngoài 0–100: 100.01")
                .hasMessageContaining("competitivenessScore thiếu hoặc ngoài 0–100: -1")
                .hasMessageContaining("Dòng 3 (13): sourceCostUsd thiếu hoặc ≤ 0")
                .hasMessageContaining("suggestedPriceUsd thiếu hoặc ≤ 0: null")
                .hasMessageContaining("Dòng 4 (14): sourceCostUsd = 0.01 USD quy đổi thành 0 ₫");
    }

    @Test
    void run_tableNotEmpty_skips() {
        CatalogProductRepository repo = mock(CatalogProductRepository.class);
        when(repo.count()).thenReturn(49L);
        CatalogSeeder seeder = new CatalogSeeder(repo, PRICING, JsonMapper.builder().build(), new DefaultResourceLoader());

        seeder.run(null);

        verify(repo, never()).saveAll(anyList());
    }

    @Test
    void run_invalidFile_savesNothing_andDoesNotStopStartup() {
        CatalogProductRepository repo = mock(CatalogProductRepository.class);
        CatalogSeeder seeder = new CatalogSeeder(repo, PRICING, JsonMapper.builder().build(), new DefaultResourceLoader());
        ReflectionTestUtils.setField(seeder, "seedFile", "classpath:seed/khong-ton-tai.json");

        seeder.run(null);

        verify(repo, never()).saveAll(any());
    }

    /** File tạm đi kèm mã nguồn phải qua được chính các kiểm tra trên, kể cả 2 sản phẩm đồng điểm. */
    @Test
    void bundledSeedFile_isValid() {
        CatalogProductRepository repo = mock(CatalogProductRepository.class);
        CatalogSeeder seeder = new CatalogSeeder(repo, PRICING, JsonMapper.builder().build(), new DefaultResourceLoader());
        ReflectionTestUtils.setField(seeder, "seedFile", "classpath:seed/catalog_products.json");

        seeder.run(null);

        verify(repo).saveAll(anyList());
    }
}
