package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.research.ProductAnalysisResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ResearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * API #17, #18 (Contract C.1). Quyền USER do SecurityConfig áp cho /api/**.
 */
@RestController
@RequestMapping("/api/products/{id}")
@RequiredArgsConstructor
public class ResearchController {

    private final ResearchService researchService;

    /** #17: không có request body; luôn trả 200 (kể cả lần đầu) vì là UPSERT (Contract C.1). */
    @PostMapping("/analyze")
    public ProductAnalysisResponse analyze(@PathVariable Long id) {
        return researchService.analyze(CurrentUser.id(), id);
    }

    /** #18: chưa phân tích → 404. */
    @GetMapping("/analysis")
    public ProductAnalysisResponse getAnalysis(@PathVariable Long id) {
        return researchService.getAnalysis(CurrentUser.id(), id);
    }
}
