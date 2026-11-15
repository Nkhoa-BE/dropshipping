package com.dropshipassistant.backend.dto.supplier;

import com.dropshipassistant.backend.entity.Supplier;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonRawValue;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse.orEmpty;

/**
 * Chi tiết nhà cung cấp: #52 (USER) và #54–#58 (ADMIN) — Contract V2.6, A.5.
 * Toàn bộ trường của entity theo thứ tự nhóm (định danh, liên hệ, tài chính, năng lực, hệ thống).
 * productCount/linkedProductCount: cùng cách SupplierSummaryResponse (mỗi vai trò chỉ thấy trường của mình).
 * Ba mảng JSON trả thẳng chuỗi đã lưu (@JsonRawValue), null → "[]".
 */
public record SupplierDetailResponse(
        Long id,
        // Định danh & pháp lý
        String name,
        String englishName,
        String shortName,
        String taxCode,
        String registeredAddress,
        String address,
        String legalRepName,
        String legalRepTitle,
        String businessLicenseUrl,
        // Liên hệ
        String contactName,
        String contactTitle,
        String phone,
        String landline,
        String email,
        String link,
        // Tài chính & thanh toán
        String bankAccountNumber,
        String bankAccountName,
        String bankName,
        String bankBranch,
        @JsonRawValue String paymentMethods,
        String paymentTerms,
        BigDecimal creditLimit,
        String invoiceEmail,
        String taxNote,
        // Năng lực cung ứng
        @JsonRawValue String productCategories,
        String supplyCapacity,
        Integer leadTimeDays,
        Integer moq,
        @JsonRawValue String certifications,
        String afterSalesPolicy,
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
                s.getName(), s.getEnglishName(), s.getShortName(), s.getTaxCode(), s.getRegisteredAddress(),
                s.getAddress(), s.getLegalRepName(), s.getLegalRepTitle(), s.getBusinessLicenseUrl(),
                s.getContactName(), s.getContactTitle(), s.getPhone(), s.getLandline(), s.getEmail(), s.getLink(),
                s.getBankAccountNumber(), s.getBankAccountName(), s.getBankName(), s.getBankBranch(),
                orEmpty(s.getPaymentMethods()), s.getPaymentTerms(), s.getCreditLimit(), s.getInvoiceEmail(),
                s.getTaxNote(),
                orEmpty(s.getProductCategories()), s.getSupplyCapacity(), s.getLeadTimeDays(), s.getMoq(),
                orEmpty(s.getCertifications()), s.getAfterSalesPolicy(),
                s.getActive(), s.getCreatedAt(), s.getUpdatedAt(), productCount, linkedProductCount);
    }
}
