package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.catalog.AdoptCatalogRequest;
import com.dropshipassistant.backend.dto.catalog.CatalogDetailResponse;
import com.dropshipassistant.backend.dto.catalog.CatalogListResponse;
import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.CatalogService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * #49–#51 (Contract A.12). Phân quyền không cần cấu hình thêm: /api/** đã yêu cầu ROLE_USER trong
 * SecurityConfig nên Admin gọi sẽ nhận 403 (A.1: Admin không dùng API kinh doanh).
 */
@RestController
@RequestMapping("/api/catalog")
@RequiredArgsConstructor
public class CatalogController {

    private final CatalogService catalogService;

    @GetMapping
    public CatalogListResponse list(@RequestParam(required = false) String category,
                                    @RequestParam(required = false) String q,
                                    @RequestParam(required = false) String sort) {
        return catalogService.list(CurrentUser.id(), category, q, sort);
    }

    @GetMapping("/{id}")
    public CatalogDetailResponse detail(@PathVariable Long id) {
        return catalogService.detail(CurrentUser.id(), id);
    }

    /** Body tùy chọn (required = false): không gửi body thì dùng giá gợi ý CJ (F.10). */
    @PostMapping("/{id}/adopt")
    public ResponseEntity<ProductResponse> adopt(@PathVariable Long id,
                                                 @Valid @RequestBody(required = false) AdoptCatalogRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.adopt(CurrentUser.id(), id, request));
    }
}
