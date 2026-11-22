package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleResponse;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleUpdateRequest;
import com.dropshipassistant.backend.service.AdminComplianceRuleService;
import com.dropshipassistant.backend.util.QueryParams;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API #40–#42 (Contract A.9). Quyền ADMIN do SecurityConfig áp cho /api/admin/**.
 * Không dùng @Valid: kiểm tra nằm trong ComplianceRuleValidator để seeder và API dùng chung một bộ quy tắc
 * (lỗi vẫn trả 400 VALIDATION_ERROR qua BusinessException). Không có DELETE: quy tắc chỉ tắt (A.3).
 */
@RestController
@RequestMapping("/api/admin/compliance-rules")
@RequiredArgsConstructor
public class AdminComplianceRuleController {

    private final AdminComplianceRuleService adminComplianceRuleService;

    /**
     * #40: ?active=true|false (tùy chọn); giá trị khác → 400. Nhận String rồi tự đọc vì bộ chuyển Boolean
     * của Spring nhận cả yes/no/on/off/1/0.
     */
    @GetMapping
    public List<ComplianceRuleResponse> findAll(@RequestParam(required = false) String active) {
        return adminComplianceRuleService.findAll(QueryParams.optionalBoolean(active, "active"));
    }

    /** #41: 201; trùng ruleCode → 409. */
    @PostMapping
    public ResponseEntity<ComplianceRuleResponse> create(@RequestBody ComplianceRuleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminComplianceRuleService.create(request));
    }

    /** #42: PUT thay thế toàn bộ, active bắt buộc, không đổi được ruleCode. */
    @PutMapping("/{id}")
    public ComplianceRuleResponse update(@PathVariable Long id, @RequestBody ComplianceRuleUpdateRequest request) {
        return adminComplianceRuleService.update(id, request);
    }
}
