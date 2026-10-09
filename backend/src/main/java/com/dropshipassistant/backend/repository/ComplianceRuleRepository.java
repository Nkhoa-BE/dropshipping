package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ComplianceRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ComplianceRuleRepository extends JpaRepository<ComplianceRule, Long> {

    List<ComplianceRule> findByActiveTrue();

    List<ComplianceRule> findByActive(Boolean active);

    boolean existsByRuleCode(String ruleCode);
}
