package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.ComplianceCheck;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ComplianceCheckRepository extends JpaRepository<ComplianceCheck, Long> {

    List<ComplianceCheck> findByContentIdOrderByCheckedAtDesc(Long contentId);

    /** API #26: mới nhất trước; trùng checkedAt thì id lớn hơn (tạo sau) đứng trước (Contract A.10). */
    List<ComplianceCheck> findByContentIdOrderByCheckedAtDescIdDesc(Long contentId);

    Optional<ComplianceCheck> findFirstByContentIdOrderByCheckedAtDesc(Long contentId);

    Optional<ComplianceCheck> findByIdAndContentProductUserId(Long id, Long userId);
}