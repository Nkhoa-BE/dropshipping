package com.dropshipassistant.backend.dto.finance;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record FinanceEntryRequest(

        @NotNull(message = "Số tiền không được để trống")
        @DecimalMin(value = "0", inclusive = false, message = "Số tiền phải lớn hơn 0")
        @Digits(integer = 13, fraction = 2, message = "Số tiền tối đa 13 chữ số phần nguyên và 2 chữ số lẻ")
        BigDecimal amount,

        @NotBlank(message = "Mô tả không được để trống")
        @Size(max = 255, message = "Mô tả tối đa 255 ký tự")
        String description,

        @NotNull(message = "Ngày phát sinh không được để trống")
        @PastOrPresent(message = "Ngày phát sinh không được ở tương lai")
        @JsonFormat(pattern = "yyyy-MM-dd")
        LocalDate date
) {
}
