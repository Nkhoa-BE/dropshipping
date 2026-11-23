package com.dropshipassistant.backend.dto.account;

import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;

import java.time.LocalDateTime;

/**
 * Response #59, #60 (Contract V2.9, A.1.7). Luôn có đủ 6 key (trường chưa nhập là null).
 * Không có id, status, passwordHash: người dùng chỉ xem thông tin của chính mình, các trường đó không cần
 * và không được lộ ra. Tách khỏi UserSummary (login) và AdminUserResponse (#37) vì tập trường khác nhau.
 */
public record ProfileResponse(
        String email,
        String fullName,
        String phone,
        String shopName,
        UserRole role,
        LocalDateTime createdAt
) {
    public static ProfileResponse from(User user) {
        return new ProfileResponse(user.getEmail(), user.getFullName(), user.getPhone(), user.getShopName(),
                user.getRole(), user.getCreatedAt());
    }
}
