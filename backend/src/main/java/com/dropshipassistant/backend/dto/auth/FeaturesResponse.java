package com.dropshipassistant.backend.dto.auth;

/**
 * #44 (V2.4 dòng 18): cờ bật/tắt chức năng để Frontend ẩn nút khi chức năng tắt.
 * googleClientId không phải bí mật (Google công khai nó trong trang đăng nhập); null khi Google tắt.
 */
public record FeaturesResponse(boolean passwordReset, boolean googleLogin, String googleClientId) {
}
