package com.dropshipassistant.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;

/** #47 (V2.4 dòng 21): idToken là "credential" do Google Identity Services trả về ở Frontend. */
public record GoogleLoginRequest(
        @NotBlank(message = "Thiếu mã xác thực Google")
        String idToken
) {
}
