package com.dropshipassistant.backend.dto.account;

import jakarta.validation.constraints.NotBlank;

/** #48 (V2.4 dòng 20): nhập lại mật khẩu để xác nhận, phòng khi token bị lộ. */
public record DeleteAccountRequest(
        @NotBlank(message = "Vui lòng nhập mật khẩu để xác nhận")
        String password
) {
}
