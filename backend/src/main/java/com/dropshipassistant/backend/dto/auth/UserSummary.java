package com.dropshipassistant.backend.dto.auth;

import com.dropshipassistant.backend.entity.enums.UserRole;

public record UserSummary(
        Long id,
        String email,
        UserRole role
) {
}

