package com.dropshipassistant.backend.dto.chat;

import java.math.BigDecimal;

/**
 * Phần tử suggestedProducts[] của ChatMessage (Contract V2.15, A.13). catalogId do Backend tra theo referenceId
 * lúc lưu tin trả lời; không có trong Kho thì null (giao diện không gắn liên kết).
 */
public record SuggestedProductItem(String referenceId, Long catalogId, String name, BigDecimal overallScore) {
}
