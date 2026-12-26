package com.dropshipassistant.backend.dto.dashboard;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Số liệu kinh doanh 30 ngày gửi kèm câu hỏi chatbot (Contract V2.15, A.13 "Dữ liệu gửi sang C.5").
 * overview lấy từ #34 (bỏ from/to vì đã có ở ngoài), products là items của #35 sort=profit (tối đa 20),
 * alerts là items của #36. Không có email, userId hay dữ liệu tài khoản.
 */
public record DashboardSnapshot(
        LocalDate from,
        LocalDate to,
        Overview overview,
        List<ProductPerformanceResponse> products,
        List<DashboardAlertResponse> alerts
) {
    public record Overview(long productCount, BigDecimal totalCost, BigDecimal totalRevenue, BigDecimal profit,
                           BigDecimal profitMargin) {
    }

    /** Bản rút gọn: giữ from, to, overview; chỉ lấy n phần tử đầu của products và alerts. */
    public DashboardSnapshot limit(int productCount, int alertCount) {
        return new DashboardSnapshot(from, to, overview, products.subList(0, productCount), alerts.subList(0, alertCount));
    }
}
