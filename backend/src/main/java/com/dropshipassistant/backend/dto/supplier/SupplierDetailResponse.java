package com.dropshipassistant.backend.dto.supplier;

import com.dropshipassistant.backend.entity.Supplier;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonRawValue;

import java.time.LocalDateTime;

import static com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse.orEmpty;

/**
 * Chi tiết nhà cung cấp: #52 (USER) và #54–#58 (ADMIN) — Contract V2.7, A.5.
 * Toàn bộ trường của entity theo thứ tự nhóm (định danh, liên hệ, ngân hàng & thanh toán, năng lực, hệ thống).
 * productCount/linkedProductCount: cùng cách SupplierSummaryResponse (mỗi vai trò chỉ thấy trường của mình).
 * Hai mảng JSON trả thẳng chuỗi đã lưu (@JsonRawValue), null → "[]".
 */
public record SupplierDetailResponse(
        Long id,
        // Định danh
        String name,
        String registeredAddress,
        String address,
        // Liên hệ
        String contactName,
        String contactTitle,
        String phone,
        String email,
        String link,
        // Ngân hàng & thanh toán
        String bankAccountNumber,
        String bankAccountName,
        String bankName,
        String bankBranch,
        @JsonRawValue String paymentMethods,
        // Năng lực cung ứng
        @JsonRawValue String productCategories,
        String supplyCapacity,
        Integer leadTimeDays,
        Integer moq,
        // Hệ thống
        Boolean active,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long productCount,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long linkedProductCount
) {

    /** #52. */
    public static SupplierDetailResponse forUser(Supplier s, long productCount) {
        return of(s, productCount, null);
    }

    /** #54–#58. */
    public static SupplierDetailResponse forAdmin(Supplier s, long linkedProductCount) {
        return of(s, null, linkedProductCount);
    }

    private static SupplierDetailResponse of(Supplier s, Long productCount, Long linkedProductCount) {
        return new SupplierDetailResponse(s.getId(),
                s.getName(), s.getRegisteredAddress(), s.getAddress(),
                s.getContactName(), s.getContactTitle(), s.getPhone(), s.getEmail(), s.getLink(),
                s.getBankAccountNumber(), s.getBankAccountName(), s.getBankName(), s.getBankBranch(),
                orEmpty(s.getPaymentMethods()),
                orEmpty(s.getProductCategories()), s.getSupplyCapacity(), s.getLeadTimeDays(), s.getMoq(),
                s.getActive(), s.getCreatedAt(), s.getUpdatedAt(), productCount, linkedProductCount);
    }
}
