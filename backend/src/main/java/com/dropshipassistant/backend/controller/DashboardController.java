package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.dashboard.DashboardAlertResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardListResponse;
import com.dropshipassistant.backend.dto.dashboard.DashboardOverviewResponse;
import com.dropshipassistant.backend.dto.dashboard.ProductPerformanceResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/overview")
    public DashboardOverviewResponse overview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return dashboardService.overview(CurrentUser.id(), from, to);
    }

    @GetMapping("/products")
    public DashboardListResponse<ProductPerformanceResponse> products(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String sort) {
        return dashboardService.products(CurrentUser.id(), from, to, sort);
    }

    @GetMapping("/alerts")
    public DashboardListResponse<DashboardAlertResponse> alerts(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return dashboardService.alerts(CurrentUser.id(), from, to);
    }
}
