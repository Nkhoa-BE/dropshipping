package com.dropshipassistant.backend.dto.supplier;

import com.dropshipassistant.backend.entity.Supplier;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonRawValue;

/**
 * Một phần tử của #9 (USER) và #53 (ADMIN) — Contract V2.6, A.5.
 *
 * Quyết định kỹ thuật:
 * - Một record cho cả hai vai trò; productCount (USER: số sản phẩm của người gọi) và linkedProductCount
 *   (ADMIN: tổng liên kết mọi người bán) mang NON_NULL riêng từng trường, nên mỗi vai trò chỉ thấy đúng trường
 *   của mình mà các trường khác vẫn xuất null bình thường. Hai record riêng thì lặp 12 trường giống hệt nhau.
 * - productCategories lưu sẵn dạng JSON nên trả thẳng (@JsonRawValue) như ComplianceRuleResponse; null → "[]"
 *   để Frontend luôn nhận mảng.
 * - Bản tóm tắt không có dữ liệu ngân hàng/pháp lý: danh sách dùng để chọn, chi tiết xem ở #52/#54.
 */
public record SupplierSummaryResponse(
        Long id,
        String name,
        String shortName,
        String taxCode,
        String address,
        String phone,
        String email,
        String link,
        @JsonRawValue String productCategories,
        Integer leadTimeDays,
        Integer moq,
        Boolean active,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long productCount,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long linkedProductCount
) {
    static final String EMPTY_ARRAY = "[]";

    /** #9. */
    public static SupplierSummaryResponse forUser(Supplier s, long productCount) {
        return of(s, productCount, null);
    }

    /** #53. */
    public static SupplierSummaryResponse forAdmin(Supplier s, long linkedProductCount) {
        return of(s, null, linkedProductCount);
    }

    private static SupplierSummaryResponse of(Supplier s, Long productCount, Long linkedProductCount) {
        return new SupplierSummaryResponse(s.getId(), s.getName(), s.getShortName(), s.getTaxCode(),
                s.getAddress(), s.getPhone(), s.getEmail(), s.getLink(), orEmpty(s.getProductCategories()),
                s.getLeadTimeDays(), s.getMoq(), s.getActive(), productCount, linkedProductCount);
    }

    static String orEmpty(String jsonArray) {
        return jsonArray == null ? EMPTY_ARRAY : jsonArray;
    }
}
