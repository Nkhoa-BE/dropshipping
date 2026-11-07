package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.product.ProductRequest;
import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.dto.product.ProductSummaryResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ProductService;
import com.dropshipassistant.backend.service.ProductSummaryService;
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
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;
    private final ProductSummaryService productSummaryService;

    @PostMapping
    public ResponseEntity<ProductResponse> create(@Valid @RequestBody ProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(CurrentUser.id(), request));
    }

    /** #4: kèm 5 trường tóm tắt (Contract A.4, V2.4 dòng 14). */
    @GetMapping
    public List<ProductSummaryResponse> findAll() {
        return productSummaryService.findAll(CurrentUser.id());
    }

    /** #5: kèm 5 trường tóm tắt cho đầu trang chi tiết. #3, #6 vẫn trả ProductResponse. */
    @GetMapping("/{id}")
    public ProductSummaryResponse findById(@PathVariable Long id) {
        return productSummaryService.findById(CurrentUser.id(), id);
    }

    @PutMapping("/{id}")
    public ProductResponse update(@PathVariable Long id, @Valid @RequestBody ProductRequest request) {
        return productService.update(CurrentUser.id(), id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        productService.delete(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }
}
