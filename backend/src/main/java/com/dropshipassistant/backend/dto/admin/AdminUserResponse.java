package com.dropshipassistant.backend.dto.admin;

import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;

import java.time.LocalDateTime;

/**
 * Response #37 (từng phần tử) và #38, #39 (Contract A.9).
 * Chỉ gồm thông tin tài khoản mà Admin được xem (A.3 Admin): email, vai trò, trạng thái, ngày tạo.
 * Tách riêng khỏi UserSummary (dùng cho login) vì hai nơi có tập trường khác nhau và có thể thay đổi độc lập;
 * không bao giờ đưa passwordHash ra ngoài.
 */
public record AdminUserResponse(
        Long id,
        String email,
        UserRole role,
        UserStatus status,
        LocalDateTime createdAt
) {
    public static AdminUserResponse from(User user) {
        return new AdminUserResponse(user.getId(), user.getEmail(), user.getRole(), user.getStatus(),
                user.getCreatedAt());
    }
}
