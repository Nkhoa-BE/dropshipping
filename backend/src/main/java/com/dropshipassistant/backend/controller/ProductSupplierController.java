package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierCreateRequest;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierResponse;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierUpdateRequest;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ProductSupplierService;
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
@RequestMapping("/api")
@RequiredArgsConstructor
public class ProductSupplierController {

    private final ProductSupplierService productSupplierService;

    @PostMapping("/products/{productId}/suppliers")
    public ResponseEntity<ProductSupplierResponse> create(@PathVariable Long productId,
                                                          @Valid @RequestBody ProductSupplierCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(productSupplierService.create(CurrentUser.id(), productId, request));
    }

    @GetMapping("/products/{productId}/suppliers")
    public List<ProductSupplierResponse> findByProduct(@PathVariable Long productId) {
        return productSupplierService.findByProduct(CurrentUser.id(), productId);
    }

    @PutMapping("/product-suppliers/{id}")
    public ProductSupplierResponse update(@PathVariable Long id,
                                          @Valid @RequestBody ProductSupplierUpdateRequest request) {
        return productSupplierService.update(CurrentUser.id(), id, request);
    }

    @DeleteMapping("/product-suppliers/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        productSupplierService.delete(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/product-suppliers/{id}/apply-cost")
    public ProductResponse applyCost(@PathVariable Long id) {
        return productSupplierService.applyCost(CurrentUser.id(), id);
    }
}
