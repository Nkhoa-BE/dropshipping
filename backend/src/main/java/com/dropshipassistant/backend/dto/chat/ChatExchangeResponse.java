package com.dropshipassistant.backend.dto.chat;

/** Response 200 của #62 (Contract V2.15, A.13). */
public record ChatExchangeResponse(ChatMessageResponse userMessage, ChatMessageResponse assistantMessage) {
}
