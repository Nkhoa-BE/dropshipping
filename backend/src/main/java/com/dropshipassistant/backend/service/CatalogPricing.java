package com.dropshipassistant.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/**
 * Quy đổi giá kho USD → VND (Contract A.12, F.3): giá USD × tỷ giá cố định, làm tròn HALF_UP đến 1.000 ₫.
 * Tách component riêng vì cả CatalogService (trả giá) và CatalogSeeder (chặn giá quy đổi bằng 0 ₫) cùng dùng,
 * để hai nơi không thể làm tròn khác nhau.
 * Tỷ giá cố định thay vì gọi API tỷ giá: điểm trong kho được Duy tính bằng đúng tỷ giá F.3, đổi tỷ giá
 * lúc chạy sẽ làm giá hiển thị lệch với điểm.
 */
@Component
public class CatalogPricing {

    private final BigDecimal usdVndRate;
    private final LocalDate rateDate;

    /** Nhận chuỗi rồi tự parse để cấu hình sai (rate ≤ 0, ngày sai định dạng) làm ứng dụng dừng ngay lúc khởi động. */
    public CatalogPricing(@Value("${app.catalog.usd-vnd-rate}") BigDecimal usdVndRate,
                          @Value("${app.catalog.rate-date}") String rateDate) {
        if (usdVndRate == null || usdVndRate.signum() <= 0) {
            throw new IllegalStateException("app.catalog.usd-vnd-rate phải lớn hơn 0");
        }
        this.usdVndRate = usdVndRate;
        this.rateDate = LocalDate.parse(rateDate);
    }

    /**
     * setScale(-3) làm tròn đến hàng nghìn; setScale(0) sau đó đưa về dạng số nguyên thường
     * (2250000 thay vì 2.25E+6) để JSON và cột DECIMAL nhận đúng giá trị.
     */
    public BigDecimal toVnd(BigDecimal usd) {
        return usd.multiply(usdVndRate).setScale(-3, RoundingMode.HALF_UP).setScale(0, RoundingMode.UNNECESSARY);
    }

    public BigDecimal usdVndRate() {
        return usdVndRate;
    }

    public LocalDate rateDate() {
        return rateDate;
    }
}
