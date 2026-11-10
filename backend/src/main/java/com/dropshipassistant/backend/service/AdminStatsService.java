package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.admin.AdminStatsResponse;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.AiUsageLogRepository;
import com.dropshipassistant.backend.repository.AiUsageStatRow;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * API #43 (Contract A.9, V2.4 dòng 12). Chỉ đọc số liệu tổng hợp; không truy cập dữ liệu kinh doanh của người dùng.
 */
@Service
@RequiredArgsConstructor
public class AdminStatsService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final UserRepository userRepository;
    private final AiUsageLogRepository aiUsageLogRepository;

    /**
     * from, to tùy chọn và độc lập; không truyền cả hai = toàn bộ thời gian (không mặc định 30 ngày).
     * Đổi sang mốc giờ: start = from 00:00 (gồm), end = (to + 1 ngày) 00:00 (loại trừ), nên to tính trọn ngày
     * mà không phụ thuộc phần mili giây. Giờ theo múi giờ của JVM (Asia/Ho_Chi_Minh), cùng múi với created_at.
     */
    @Transactional(readOnly = true)
    public AdminStatsResponse stats(LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "from không được sau to");
        }
        LocalDateTime start = from == null ? null : from.atStartOfDay();
        LocalDateTime end = to == null ? null : to.plusDays(1).atStartOfDay();

        AdminStatsResponse.Users users = new AdminStatsResponse.Users(
                userRepository.countByStatusNot(UserStatus.DELETED),
                userRepository.countByStatus(UserStatus.ACTIVE),
                userRepository.countByStatus(UserStatus.LOCKED),
                userRepository.countCreatedBetween(start, end));

        Map<AiFeature, AiUsageStatRow> rows = new EnumMap<>(AiFeature.class);
        for (AiUsageStatRow row : aiUsageLogRepository.summarize(start, end)) {
            rows.put(row.getFeature(), row);
        }
        // Luôn đủ 3 chức năng theo thứ tự khai báo của enum (khớp ví dụ Contract); thiếu dòng = 0 lượt gọi
        List<AdminStatsResponse.AiUsage> aiUsage = Arrays.stream(AiFeature.values())
                .map(feature -> toAiUsage(feature, rows.get(feature)))
                .toList();

        return new AdminStatsResponse(from, to, users, aiUsage);
    }

    /** 0 lượt gọi → successRate, avgDurationMs = null: "chưa có dữ liệu" khác "thành công 0%". */
    static AdminStatsResponse.AiUsage toAiUsage(AiFeature feature, AiUsageStatRow row) {
        long total = row == null || row.getTotal() == null ? 0 : row.getTotal();
        if (total == 0) {
            return new AdminStatsResponse.AiUsage(feature, 0, 0, 0, null, null);
        }
        long success = row.getSuccess() == null ? 0 : row.getSuccess();
        BigDecimal successRate = BigDecimal.valueOf(success).multiply(HUNDRED)
                .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
        Long avgDurationMs = row.getAvgDuration() == null ? null : Math.round(row.getAvgDuration());
        return new AdminStatsResponse.AiUsage(feature, total, success, total - success, successRate, avgDurationMs);
    }
}
