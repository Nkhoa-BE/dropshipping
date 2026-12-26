package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.supplier.SupplierDetailResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierRequest;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.service.AdminSupplierService;
import com.dropshipassistant.backend.util.QueryParams;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API #53–#58 (Contract V2.6, A.9). Quyền ADMIN do SecurityConfig áp cho /api/admin/** (USER gọi → 403),
 * nên không cần @PreAuthorize. Bật/tắt bằng PATCH riêng (không qua PUT) giống #38/#39: hành động rõ nghĩa,
 * idempotent, và PUT gửi lại nguyên form không vô tình kích hoạt lại nhà cung cấp đã ngừng.
 */
@RestController
@RequestMapping("/api/admin/suppliers")
@RequiredArgsConstructor
public class AdminSupplierController {

    private final AdminSupplierService adminSupplierService;

    /**
     * #53: ?active=true|false, ?q=một phần tên (đều tùy chọn; V2.7 không tìm theo mã số thuế). active khác
     * true/false → 400; chuỗi rỗng (Frontend gửi cho "Tất cả") = không lọc.
     */
    @GetMapping
    public List<SupplierSummaryResponse> findAll(@RequestParam(required = false) String active,
                                                 @RequestParam(required = false) String q) {
        return adminSupplierService.findAll(QueryParams.optionalBoolean(active, "active"), q);
    }

    /** #54. */
    @GetMapping("/{id}")
    public SupplierDetailResponse findById(@PathVariable Long id) {
        return adminSupplierService.findById(id);
    }

    /** #55: 201; 409 trùng tên. */
    @PostMapping
    public ResponseEntity<SupplierDetailResponse> create(@Valid @RequestBody SupplierRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminSupplierService.create(request));
    }

    /** #56: PUT thay thế toàn bộ (trừ active). */
    @PutMapping("/{id}")
    public SupplierDetailResponse update(@PathVariable Long id, @Valid @RequestBody SupplierRequest request) {
        return adminSupplierService.update(id, request);
    }

    /** #57: CJ Dropshipping → 400 INVALID_STATE. */
    @PatchMapping("/{id}/deactivate")
    public SupplierDetailResponse deactivate(@PathVariable Long id) {
        return adminSupplierService.deactivate(id);
    }

    /** #58. */
    @PatchMapping("/{id}/activate")
    public SupplierDetailResponse activate(@PathVariable Long id) {
        return adminSupplierService.activate(id);
    }
}
