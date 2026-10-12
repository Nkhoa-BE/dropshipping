package com.dropshipassistant.backend.dto.productsource;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ProductSupplierCreateRequest(

        @NotNull(message = "Nhà cung cấp không được để trống")
        Long supplierId,

        @NotNull(message = "Giá nguồn không được để trống")
        @DecimalMin(value = "0", inclusive = false, message = "Giá nguồn phải lớn hơn 0")
        @Digits(integer = 13, fraction = 2, message = "Giá nguồn tối đa 13 chữ số phần nguyên và 2 chữ số lẻ")
        BigDecimal sourcePrice
) {
}
