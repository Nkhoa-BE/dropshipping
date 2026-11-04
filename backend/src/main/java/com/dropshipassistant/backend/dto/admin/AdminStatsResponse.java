package com.dropshipassistant.backend.dto.admin;

import com.dropshipassistant.backend.entity.enums.AiFeature;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Response #43 (Contract A.9, V2.4 dòng 12). from/to null khi không truyền.
 */
public record AdminStatsResponse(
        LocalDate from,
        LocalDate to,
        Users users,
        List<AiUsage> aiUsage
) {
    /** total/active/locked là số hiện tại; newInPeriod lọc theo ngày tạo tài khoản. */
    public record Users(long total, long active, long locked, long newInPeriod) {
    }

    /**
     * successRate (0–100, 2 chữ số lẻ) và avgDurationMs là kiểu bao để trả null khi total = 0:
     * "chưa có lượt gọi" khác "thành công 0%".
     */
    public record AiUsage(AiFeature feature, long total, long success, long failed,
                          BigDecimal successRate, Long avgDurationMs) {
    }
}
