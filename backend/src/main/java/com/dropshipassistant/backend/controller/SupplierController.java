package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.supplier.SupplierRequest;
import com.dropshipassistant.backend.dto.supplier.SupplierResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.SupplierService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
@RequiredArgsConstructor
public class SupplierController {

    private final SupplierService supplierService;

    @PostMapping
    public ResponseEntity<SupplierResponse> create(@Valid @RequestBody SupplierRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(supplierService.create(CurrentUser.id(), request));
    }

    /** #9: kèm productCount (Contract A.5, V2.4 dòng 14). #8, #10 vẫn trả SupplierResponse. */
    @GetMapping
    public List<SupplierSummaryResponse> findAll() {
        return supplierService.findAllSummary(CurrentUser.id());
    }

    @PutMapping("/{id}")
    public SupplierResponse update(@PathVariable Long id, @Valid @RequestBody SupplierRequest request) {
        return supplierService.update(CurrentUser.id(), id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        supplierService.delete(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }
}
