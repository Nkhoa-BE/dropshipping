package com.dropshipassistant.backend.dto.chat;

import com.dropshipassistant.backend.entity.enums.ChatRole;

import java.time.LocalDateTime;
import java.util.List;

/**
 * ChatMessage (Contract V2.15, A.13). Tin USER: inScope = null, sources = [], suggestedProducts = []
 * (mảng rỗng thay cho null để giao diện khỏi kiểm null).
 */
public record ChatMessageResponse(
        Long id,
        ChatRole role,
        String content,
        Long productId,
        Boolean inScope,
        List<String> sources,
        List<SuggestedProductItem> suggestedProducts,
        LocalDateTime createdAt
) {
}
