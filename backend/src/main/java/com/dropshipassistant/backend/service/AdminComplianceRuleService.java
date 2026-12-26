package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleResponse;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleUpdateRequest;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ComplianceRuleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * API #40–#42 (Contract A.9). Mọi kiểm tra dữ liệu nằm ở ComplianceRuleValidator (dùng chung với seeder);
 * service chỉ lo tồn tại, trùng mã và lưu. Không có API xóa: quy tắc chỉ tắt bằng active = false (A.3).
 */
@Service
@RequiredArgsConstructor
public class AdminComplianceRuleService {

    private final ComplianceRuleRepository complianceRuleRepository;
    private final ComplianceRuleValidator validator;

    /** #40: active null → tất cả. */
    @Transactional(readOnly = true)
    public List<ComplianceRuleResponse> findAll(Boolean active) {
        List<ComplianceRule> rules = active == null
                ? complianceRuleRepository.findAllByOrderByCreatedAtDescIdDesc()
                : complianceRuleRepository.findByActiveOrderByCreatedAtDescIdDesc(active);
        return rules.stream().map(ComplianceRuleResponse::from).toList();
    }

    /**
     * #41. Kiểm tra trùng trước để trả thông báo rõ ràng; hai request cùng lúc vẫn bị khóa duy nhất
     * trong CSDL chặn và GlobalExceptionHandler trả 409, nên không cần khóa ở tầng ứng dụng.
     */
    @Transactional
    public ComplianceRuleResponse create(ComplianceRuleRequest request) {
        ComplianceRule rule = validator.toNewEntity(request);
        if (complianceRuleRepository.existsByRuleCode(rule.getRuleCode())) {
            throw BusinessException.conflict("ruleCode đã tồn tại: " + rule.getRuleCode());
        }
        return ComplianceRuleResponse.from(complianceRuleRepository.saveAndFlush(rule));
    }

    /** #42. saveAndFlush để response có updatedAt mới. */
    @Transactional
    public ComplianceRuleResponse update(Long id, ComplianceRuleUpdateRequest request) {
        ComplianceRule rule = complianceRuleRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy quy tắc"));
        validator.applyUpdate(rule, request);
        return ComplianceRuleResponse.from(complianceRuleRepository.saveAndFlush(rule));
    }
}
