package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.dashboard.AlertType;
import com.dropshipassistant.backend.dto.dashboard.DashboardAlertResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardListResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardOverviewResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardSnapshot;
import com.dropshipassistant.backend.dto.dashboard.ProductPerformanceResponse;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.CostRepository;
import com.dropshipassistant.backend.repository.ProductAmount;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.RevenueRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    /** V2.15 A.13: số sản phẩm của #35 gửi kèm câu hỏi chatbot. */
    static final int CHAT_MAX_PRODUCTS = 20;

    private final ProductRepository productRepository;
    private final CostRepository costRepository;
    private final RevenueRepository revenueRepository;
    private final int defaultDays;
    private final BigDecimal lowMarginThreshold;

    public DashboardService(ProductRepository productRepository,
                            CostRepository costRepository,
                            RevenueRepository revenueRepository,
                            @Value("${app.dashboard.default-days}") int defaultDays,
                            @Value("${app.dashboard.low-margin-threshold}") BigDecimal lowMarginThreshold) {
        this.productRepository = productRepository;
        this.costRepository = costRepository;
        this.revenueRepository = revenueRepository;
        this.defaultDays = defaultDays;
        this.lowMarginThreshold = lowMarginThreshold;
    }

    // ===== #34 =====
    @Transactional(readOnly = true)
    public DashboardOverviewResponse overview(Long userId, LocalDate from, LocalDate to) {
        DateRange range = resolveRange(from, to);
        DashboardSnapshot.Overview o = summarize(computePerformance(userId, range));
        return new DashboardOverviewResponse(range.from(), range.to(), o.productCount(),
                o.totalCost(), o.totalRevenue(), o.profit(), o.profitMargin());
    }

    // ===== #35 =====
    @Transactional(readOnly = true)
    public DashboardListResponse<ProductPerformanceResponse> products(Long userId, LocalDate from, LocalDate to,
                                                                      String sort) {
        DateRange range = resolveRange(from, to);
        return new DashboardListResponse<>(range.from(), range.to(), sortRows(computePerformance(userId, range), sort));
    }

    // ===== #36 =====
    @Transactional(readOnly = true)
    public DashboardListResponse<DashboardAlertResponse> alerts(Long userId, LocalDate from, LocalDate to) {
        DateRange range = resolveRange(from, to);
        return new DashboardListResponse<>(range.from(), range.to(), buildAlerts(computePerformance(userId, range)));
    }

    // ===== V2.15 #62: số liệu gửi kèm câu hỏi chatbot =====

    /**
     * 30 ngày gần nhất (mặc định của #34–#36), tính hiệu quả MỘT lần rồi dựng overview, products, alerts bằng đúng
     * logic của #34, #35 (sort=profit, tối đa {@value #CHAT_MAX_PRODUCTS} phần tử đầu), #36 (Contract A.13).
     */
    @Transactional(readOnly = true)
    public DashboardSnapshot chatSnapshot(Long userId) {
        DateRange range = resolveRange(null, null);
        List<ProductPerformanceResponse> rows = computePerformance(userId, range);
        List<ProductPerformanceResponse> byProfit = sortRows(rows, "profit");
        return new DashboardSnapshot(range.from(), range.to(), summarize(rows),
                List.copyOf(byProfit.subList(0, Math.min(CHAT_MAX_PRODUCTS, byProfit.size()))), buildAlerts(rows));
    }

    // ===== Helpers =====

    /** Phần tổng của #34 (dùng chung với chatbot). */
    private DashboardSnapshot.Overview summarize(List<ProductPerformanceResponse> rows) {
        BigDecimal totalCost = rows.stream().map(ProductPerformanceResponse::totalCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalRevenue = rows.stream().map(ProductPerformanceResponse::totalRevenue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal profit = totalRevenue.subtract(totalCost);
        return new DashboardSnapshot.Overview(rows.size(), totalCost, totalRevenue, profit, margin(profit, totalRevenue));
    }

    /** Thứ tự của #35 (dùng chung với chatbot). */
    private List<ProductPerformanceResponse> sortRows(List<ProductPerformanceResponse> source, String sort) {
        List<ProductPerformanceResponse> rows = new ArrayList<>(source);
        Comparator<ProductPerformanceResponse> byName =
                Comparator.comparing(ProductPerformanceResponse::name, String.CASE_INSENSITIVE_ORDER);
        if (sort == null || sort.isBlank() || sort.equals("profit")) {
            rows.sort(Comparator.comparing(ProductPerformanceResponse::profit).reversed().thenComparing(byName));
        } else if (sort.equals("name")) {
            rows.sort(byName);
        } else {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Tham số sort chỉ nhận 'profit' hoặc 'name'");
        }
        return rows;
    }

    /** Cảnh báo của #36 (dùng chung với chatbot). */
    private List<DashboardAlertResponse> buildAlerts(List<ProductPerformanceResponse> rows) {
        List<DashboardAlertResponse> alerts = new ArrayList<>();

        for (ProductPerformanceResponse p : rows) {
            boolean hasCost = p.totalCost().signum() > 0;
            boolean hasRevenue = p.totalRevenue().signum() > 0;

            if (hasCost && !hasRevenue) {
                alerts.add(toAlert(p, AlertType.NO_REVENUE, "Sản phẩm đã phát sinh chi phí nhưng chưa có doanh thu"));
            } else if (hasRevenue && p.profit().signum() < 0) {
                alerts.add(toAlert(p, AlertType.LOSS, "Sản phẩm đang lỗ: chi phí lớn hơn doanh thu"));
            } else if (hasRevenue && p.profitMargin().compareTo(lowMarginThreshold) < 0) {
                alerts.add(toAlert(p, AlertType.LOW_MARGIN,
                        "Biên lợi nhuận thấp hơn " + lowMarginThreshold.stripTrailingZeros().toPlainString() + "%"));
            }
        }

        alerts.sort(Comparator.comparing(DashboardAlertResponse::type)
                .thenComparing(DashboardAlertResponse::profit));
        return alerts;
    }

    private List<ProductPerformanceResponse> computePerformance(Long userId, DateRange range) {
        Map<Long, BigDecimal> costs = toMap(costRepository.sumByProductInRange(userId, range.from(), range.to()));
        Map<Long, BigDecimal> revenues = toMap(revenueRepository.sumByProductInRange(userId, range.from(), range.to()));

        List<ProductPerformanceResponse> rows = new ArrayList<>();
        for (Product product : productRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId)) {
            BigDecimal cost = costs.getOrDefault(product.getId(), BigDecimal.ZERO);
            BigDecimal revenue = revenues.getOrDefault(product.getId(), BigDecimal.ZERO);
            BigDecimal profit = revenue.subtract(cost);
            rows.add(new ProductPerformanceResponse(product.getId(), product.getName(),
                    cost, revenue, profit, margin(profit, revenue)));
        }
        return rows;
    }

    private Map<Long, BigDecimal> toMap(List<ProductAmount> amounts) {
        return amounts.stream().collect(Collectors.toMap(ProductAmount::getProductId, ProductAmount::getTotal));
    }

    private BigDecimal margin(BigDecimal profit, BigDecimal revenue) {
        if (revenue.signum() <= 0) {
            return null;
        }
        return profit.multiply(HUNDRED).divide(revenue, 2, RoundingMode.HALF_UP);
    }

    private DashboardAlertResponse toAlert(ProductPerformanceResponse p, AlertType type, String message) {
        return new DashboardAlertResponse(p.productId(), p.name(), type, message,
                p.totalCost(), p.totalRevenue(), p.profit(), p.profitMargin());
    }

    private DateRange resolveRange(LocalDate from, LocalDate to) {
        LocalDate end = (to != null) ? to : LocalDate.now();
        LocalDate start = (from != null) ? from : end.minusDays(defaultDays - 1L);
        if (start.isAfter(end)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Ngày bắt đầu không được sau ngày kết thúc");
        }
        return new DateRange(start, end);
    }

    private record DateRange(LocalDate from, LocalDate to) {
    }
}
