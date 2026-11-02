package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.compliance.ComplianceCheckResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ComplianceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API #25, #26 (Contract A.10). Quyền USER do SecurityConfig áp cho /api/**.
 */
@RestController
@RequestMapping("/api/contents/{id}")
@RequiredArgsConstructor
public class ComplianceController {

    private final ComplianceService complianceService;

    /** #25: không có request body; mỗi lần gọi tạo một bản ghi mới (lịch sử bất biến). */
    @PostMapping("/compliance-check")
    public ResponseEntity<ComplianceCheckResponse> check(@PathVariable Long id) {
        return ResponseEntity.status(HttpStatus.CREATED).body(complianceService.check(CurrentUser.id(), id));
    }

    /** #26: mới nhất trước. */
    @GetMapping("/compliance-checks")
    public List<ComplianceCheckResponse> history(@PathVariable Long id) {
        return complianceService.history(CurrentUser.id(), id);
    }
}
