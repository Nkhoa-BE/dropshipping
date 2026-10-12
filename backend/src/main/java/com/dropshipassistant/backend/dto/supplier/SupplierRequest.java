package com.dropshipassistant.backend.dto.supplier;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SupplierRequest(

        @NotBlank(message = "Tên nhà cung cấp không được để trống")
        @Size(max = 255, message = "Tên nhà cung cấp tối đa 255 ký tự")
        String name,

        @Pattern(regexp = "^\\s*$|^[0-9+()\\-\\s]{8,20}$",
                message = "Số điện thoại chỉ gồm chữ số, dấu +, -, (), khoảng trắng và dài 8–20 ký tự")
        String phone,

        @Email(message = "Email không đúng định dạng")
        @Size(max = 150, message = "Email tối đa 150 ký tự")
        String email,

        @Pattern(regexp = "^\\s*$|^https?://\\S+$", message = "Link phải bắt đầu bằng http:// hoặc https://")
        @Size(max = 1000, message = "Link tối đa 1000 ký tự")
        String link,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address
) {

    @JsonIgnore
    @AssertTrue(message = "Cần nhập ít nhất một thông tin liên hệ: số điện thoại, email, link hoặc địa chỉ")
    public boolean isContactProvided() {
        return hasText(phone) || hasText(email) || hasText(link) || hasText(address);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
