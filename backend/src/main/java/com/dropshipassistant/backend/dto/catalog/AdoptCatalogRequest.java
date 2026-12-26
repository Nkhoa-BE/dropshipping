package com.dropshipassistant.backend.dto.catalog;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

import java.math.BigDecimal;

/**
 * Body tùy chọn của #51 (F.10). price null hoặc không gửi body → dùng giá gợi ý CJ đã quy đổi.
 * Cùng ràng buộc và câu báo lỗi với ProductRequest.price (#3) để người dùng gặp một quy tắc duy nhất;
 * không có @NotNull vì null là hợp lệ.
 */
public record AdoptCatalogRequest(

        @DecimalMin(value = "0", inclusive = false, message = "Giá bán phải lớn hơn 0")
        @Digits(integer = 13, fraction = 2, message = "Giá bán tối đa 13 chữ số phần nguyên và 2 chữ số lẻ")
        BigDecimal price
) {
}
