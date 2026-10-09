package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ComplianceCheck;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ComplianceCheckRepository extends JpaRepository<ComplianceCheck, Long> {

    List<ComplianceCheck> findByContentIdOrderByCheckedAtDesc(Long contentId);

    Optional<ComplianceCheck> findFirstByContentIdOrderByCheckedAtDesc(Long contentId);

    Optional<ComplianceCheck> findByIdAndContentProductUserId(Long id, Long userId);
}