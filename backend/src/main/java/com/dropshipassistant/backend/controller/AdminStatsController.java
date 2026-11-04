package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.admin.AdminStatsResponse;
import com.dropshipassistant.backend.service.AdminStatsService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/**
 * API #43 (Contract A.9, V2.4 dòng 12). Quyền ADMIN do SecurityConfig áp cho /api/admin/**.
 */
@RestController
@RequestMapping("/api/admin/stats")
@RequiredArgsConstructor
public class AdminStatsController {

    private final AdminStatsService adminStatsService;

    /**
     * ?from=yyyy-MM-dd&to=yyyy-MM-dd, cả hai tùy chọn. @DateTimeFormat(ISO.DATE) cố định đúng định dạng Contract,
     * không phụ thuộc locale của máy chủ; sai định dạng hoặc ngày không tồn tại (2026-13-01) → 400.
     */
    @GetMapping
    public AdminStatsResponse stats(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return adminStatsService.stats(from, to);
    }
}
