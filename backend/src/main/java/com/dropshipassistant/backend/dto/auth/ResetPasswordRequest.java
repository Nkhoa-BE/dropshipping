package com.dropshipassistant.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** #46 (V2.4 dòng 19). newPassword cùng quy tắc với #1 đăng ký. */
public record ResetPasswordRequest(
        @NotBlank(message = "Thiếu mã đặt lại mật khẩu")
        @Size(max = 200, message = "Mã đặt lại mật khẩu không hợp lệ")
        String token,

        @NotBlank(message = "Mật khẩu không được để trống")
        @Size(min = 8, max = 64, message = "Mật khẩu phải từ 8 đến 64 ký tự")
        @Pattern(
                regexp = "^(?=.*[A-Za-z])(?=.*\\d)[\\x21-\\x7E]+$",
                message = "Mật khẩu phải có ít nhất 1 chữ cái và 1 chữ số, chỉ gồm ký tự không dấu và không có khoảng trắng"
        )
        String newPassword
) {
}
