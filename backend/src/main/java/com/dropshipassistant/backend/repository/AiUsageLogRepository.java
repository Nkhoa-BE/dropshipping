package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.AiUsageLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface AiUsageLogRepository extends JpaRepository<AiUsageLog, Long> {
    /**
     * #43: MỘT câu GROUP BY cho cả 3 chức năng. start/end null = không giới hạn đầu/cuối
     * (from, to độc lập — Contract A.9 dòng 12). end là mốc loại trừ: (to + 1 ngày) 00:00.
     * Chức năng 0 lượt gọi không có dòng nào; service tự bổ sung.
     * Dạng "(:p IS NULL OR ...)" gọn cho tham số tùy chọn; với khối lượng log của đồ án thì đủ nhanh.
     */
    @Query("""
            SELECT l.feature AS feature,
                   COUNT(l) AS total,
                   SUM(CASE WHEN l.success = true THEN 1 ELSE 0 END) AS success,
                   AVG(l.durationMs) AS avgDuration
            FROM AiUsageLog l
            WHERE (:start IS NULL OR l.createdAt >= :start)
              AND (:end IS NULL OR l.createdAt < :end)
            GROUP BY l.feature
            """)
    List<AiUsageStatRow> summarize(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}
