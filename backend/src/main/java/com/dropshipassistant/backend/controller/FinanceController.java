package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.finance.EffectivenessResponse;
import com.dropshipassistant.backend.dto.finance.FinanceEntryRequest;
import com.dropshipassistant.backend.dto.finance.FinanceEntryResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.FinanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class FinanceController {

    private final FinanceService financeService;

    @PostMapping("/products/{productId}/costs")
    public ResponseEntity<FinanceEntryResponse> createCost(@PathVariable Long productId,
                                                           @Valid @RequestBody FinanceEntryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(financeService.createCost(CurrentUser.id(), productId, request));
    }

    @GetMapping("/products/{productId}/costs")
    public List<FinanceEntryResponse> findCosts(@PathVariable Long productId) {
        return financeService.findCosts(CurrentUser.id(), productId);
    }

    @DeleteMapping("/costs/{id}")
    public ResponseEntity<Void> deleteCost(@PathVariable Long id) {
        financeService.deleteCost(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/products/{productId}/revenues")
    public ResponseEntity<FinanceEntryResponse> createRevenue(@PathVariable Long productId,
                                                              @Valid @RequestBody FinanceEntryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(financeService.createRevenue(CurrentUser.id(), productId, request));
    }

    @GetMapping("/products/{productId}/revenues")
    public List<FinanceEntryResponse> findRevenues(@PathVariable Long productId) {
        return financeService.findRevenues(CurrentUser.id(), productId);
    }

    @DeleteMapping("/revenues/{id}")
    public ResponseEntity<Void> deleteRevenue(@PathVariable Long id) {
        financeService.deleteRevenue(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/products/{productId}/effectiveness")
    public EffectivenessResponse effectiveness(@PathVariable Long productId) {
        return financeService.effectiveness(CurrentUser.id(), productId);
    }
}
