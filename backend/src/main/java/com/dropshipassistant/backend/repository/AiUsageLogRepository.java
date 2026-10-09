package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.AiUsageLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiUsageLogRepository extends JpaRepository<AiUsageLog, Long> {
}
