package com.dropshipassistant.backend.dto.content.ai;

/**
 * Request gửi AI Service: POST /content/generate (Contract C.2).
 * Không gửi price/cost: C.2 chỉ yêu cầu thông tin mô tả sản phẩm. category, description có thể null.
 */
public record AiContentRequest(
        Long productId,
        String name,
        String category,
        String description,
        String contentType
) {
}
