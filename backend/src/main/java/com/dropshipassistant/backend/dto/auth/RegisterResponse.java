package com.dropshipassistant.backend.dto.auth;

import java.time.LocalDateTime;

public record RegisterResponse(
        Long id,
        String email,
        LocalDateTime createdAt
) {
}
