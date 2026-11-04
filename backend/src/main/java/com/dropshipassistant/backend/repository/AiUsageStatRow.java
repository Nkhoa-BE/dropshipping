package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.enums.AiFeature;

/**
 * Một dòng kết quả GROUP BY feature của AiUsageLogRepository.summarize (interface projection theo alias).
 * Chỉ chứa số liệu thô; tính tỷ lệ, làm tròn và bổ sung chức năng 0 lượt gọi ở tầng service.
 */
public interface AiUsageStatRow {

    AiFeature getFeature();

    Long getTotal();

    Long getSuccess();

    Double getAvgDuration();
}
