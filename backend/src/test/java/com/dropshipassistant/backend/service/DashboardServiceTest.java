package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.dashboard.AlertType;
import com.dropshipassistant.backend.dto.dashboard.DashboardAlertResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardOverviewResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardSnapshot;
import com.dropshipassistant.backend.dto.dashboard.ProductPerformanceResponse;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.repository.CostRepository;
import com.dropshipassistant.backend.repository.ProductAmount;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.RevenueRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Số liệu gửi kèm câu hỏi chatbot (Contract V2.15, A.13) phải trùng #34, #35 (sort=profit, 20 phần tử đầu), #36
 * với khoảng 30 ngày mặc định; đồng thời giữ nguyên kết quả của #34–#36 sau khi tách hàm dùng chung.
 */
class DashboardServiceTest {

    private static final Long USER_ID = 7L;

    private ProductRepository productRepository;
    private CostRepository costRepository;
    private RevenueRepository revenueRepository;
    private DashboardService service;

    @BeforeEach
    void setUp() {
        productRepository = mock(ProductRepository.class);
        costRepository = mock(CostRepository.class);
        revenueRepository = mock(RevenueRepository.class);
        service = new DashboardService(productRepository, costRepository, revenueRepository, 30, new BigDecimal("20"));
    }

    private static ProductAmount amount(long productId, String total) {
        return new ProductAmount() {
            @Override
            public Long getProductId() {
                return productId;
            }

            @Override
            public BigDecimal getTotal() {
                return new BigDecimal(total);
            }
        };
    }

    /** 25 sản phẩm: lời, lỗ, chưa doanh thu, biên thấp, và sản phẩm không có khoản nào. */
    private void data() {
        List<Product> products = new ArrayList<>();
        List<ProductAmount> costs = new ArrayList<>();
        List<ProductAmount> revenues = new ArrayList<>();
        for (long id = 1; id <= 25; id++) {
            products.add(Product.builder().id(id).name("SP " + id).build());
            if (id <= 20) {
                costs.add(amount(id, String.valueOf(100_000 * id)));
            }
            if (id <= 15) {
                revenues.add(amount(id, String.valueOf(id % 3 == 0 ? 50_000 : 400_000 * id)));
            }
        }
        when(productRepository.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID)).thenReturn(products);
        when(costRepository.sumByProductInRange(eq(USER_ID), any(), any())).thenReturn(costs);
        when(revenueRepository.sumByProductInRange(eq(USER_ID), any(), any())).thenReturn(revenues);
    }

    @Test
    void chatSnapshot_matches34_35_36_defaultRange() {
        data();

        DashboardSnapshot s = service.chatSnapshot(USER_ID);
        DashboardOverviewResponse overview = service.overview(USER_ID, null, null);
        List<ProductPerformanceResponse> byProfit = service.products(USER_ID, null, null, "profit").items();
        List<DashboardAlertResponse> alerts = service.alerts(USER_ID, null, null).items();

        assertThat(s.to()).isEqualTo(LocalDate.now());
        assertThat(s.from()).isEqualTo(LocalDate.now().minusDays(29));
        assertThat(s.from()).isEqualTo(overview.from());
        assertThat(s.overview()).isEqualTo(new DashboardSnapshot.Overview(overview.productCount(), overview.totalCost(),
                overview.totalRevenue(), overview.profit(), overview.profitMargin()));
        assertThat(byProfit).hasSize(25);
        assertThat(s.products()).hasSize(20).isEqualTo(byProfit.subList(0, 20));
        assertThat(s.alerts()).isEqualTo(alerts).isNotEmpty();
    }

    /** #34–#36 sau khi tách hàm: cùng kết quả như logic cũ. */
    @Test
    void endpoints34to36_unchangedBehaviour() {
        data();

        DashboardOverviewResponse o = service.overview(USER_ID, null, null);
        assertThat(o.productCount()).isEqualTo(25);
        assertThat(o.totalCost()).isEqualByComparingTo("21000000");          // 100.000 × (1 + … + 20)
        assertThat(o.profit()).isEqualByComparingTo(o.totalRevenue().subtract(o.totalCost()));

        List<ProductPerformanceResponse> byProfit = service.products(USER_ID, null, null, null).items();
        for (int i = 1; i < byProfit.size(); i++) {
            assertThat(byProfit.get(i - 1).profit()).isGreaterThanOrEqualTo(byProfit.get(i).profit());
        }
        List<ProductPerformanceResponse> byName = service.products(USER_ID, null, null, "name").items();
        assertThat(byName.get(0).name()).isEqualTo("SP 1");

        List<DashboardAlertResponse> alerts = service.alerts(USER_ID, null, null).items();
        // Thứ tự loại: LOSS → NO_REVENUE → LOW_MARGIN; SP 16–20 có chi phí, không doanh thu
        assertThat(alerts).extracting(DashboardAlertResponse::type).isSortedAccordingTo(Enum::compareTo);
        assertThat(alerts).filteredOn(a -> a.type() == AlertType.NO_REVENUE).hasSize(5);
        assertThat(alerts).filteredOn(a -> a.type() == AlertType.LOSS)
                .extracting(DashboardAlertResponse::productId).containsExactlyInAnyOrder(3L, 6L, 9L, 12L, 15L);
    }

    @Test
    void chatSnapshot_fewerThan20Products_keepsAll() {
        when(productRepository.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID)).thenReturn(List.of(
                Product.builder().id(1L).name("A").build(), Product.builder().id(2L).name("B").build()));
        when(costRepository.sumByProductInRange(eq(USER_ID), any(), any())).thenReturn(List.of());
        when(revenueRepository.sumByProductInRange(eq(USER_ID), any(), any())).thenReturn(List.of());

        DashboardSnapshot s = service.chatSnapshot(USER_ID);

        assertThat(s.products()).hasSize(2);
        assertThat(s.alerts()).isEmpty();
        assertThat(s.overview().profitMargin()).isNull();
    }
}
