package com.dropshipassistant.backend.dto.product;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProductRequest(

        @NotBlank(message = "Tên sản phẩm không được để trống")
        @Size(max = 255, message = "Tên sản phẩm tối đa 255 ký tự")
        String name,

        @NotNull(message = "Giá bán không được để trống")
        @DecimalMin(value = "0", inclusive = false, message = "Giá bán phải lớn hơn 0")
        @Digits(integer = 13, fraction = 2, message = "Giá bán tối đa 13 chữ số phần nguyên và 2 chữ số lẻ")
        BigDecimal price,

        @Size(max = 5000, message = "Mô tả tối đa 5000 ký tự")
        String description,

        @Size(max = 100, message = "Danh mục tối đa 100 ký tự")
        String category,

        // V2.16: ảnh dạng data URL. Không gửi/null = giữ nguyên, "" = gỡ ảnh. 1 MB dữ liệu ≈ 1,4 triệu ký tự Base64
        @Size(max = 1_400_000, message = "Ảnh tối đa 1 MB")
        String image
) {
}