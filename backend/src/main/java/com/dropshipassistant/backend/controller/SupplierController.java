package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.supplier.SupplierDetailResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.SupplierService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Phía USER (Contract V2.6): chỉ xem nhà cung cấp dùng chung. #8 POST, #10 PUT, #11 DELETE đã bỏ: không khai báo
 * handler nên Spring trả HttpRequestMethodNotSupportedException → GlobalExceptionHandler trả 405
 * METHOD_NOT_ALLOWED (đường dẫn vẫn tồn tại nhờ #9 và #52). Không viết handler trả 405 thủ công để không có
 * code chết phải bảo trì.
 */
@RestController
@RequestMapping("/api/suppliers")
@RequiredArgsConstructor
public class SupplierController {

    private final SupplierService supplierService;

    /** #9: chỉ nhà cung cấp active, kèm productCount của người gọi. */
    @GetMapping
    public List<SupplierSummaryResponse> findAll() {
        return supplierService.findActiveSummary(CurrentUser.id());
    }

    /** #52: chi tiết; nhà cung cấp đã ngừng chỉ xem được khi người gọi còn sản phẩm gắn. */
    @GetMapping("/{id}")
    public SupplierDetailResponse findById(@PathVariable Long id) {
        return supplierService.findDetail(CurrentUser.id(), id);
    }
}
