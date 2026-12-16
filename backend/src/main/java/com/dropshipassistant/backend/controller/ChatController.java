package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.chat.ChatExchangeResponse;
import com.dropshipassistant.backend.dto.chat.ChatMessageRequest;
import com.dropshipassistant.backend.dto.chat.ChatMessageResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Chatbot #62–#64 (Contract V2.15, A.13). Chỉ User: SecurityConfig cho /api/** hasRole USER, Admin gọi → 403.
 */
@RestController
@RequestMapping("/api/chat/messages")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    /** #62: 200 (không phải 201) theo Contract. */
    @PostMapping
    public ChatExchangeResponse send(@Valid @RequestBody ChatMessageRequest request) {
        return chatService.send(CurrentUser.id(), request);
    }

    /** #63: limit đọc dạng chuỗi để "abc", "0", "101" đều trả 400 cùng thông báo. */
    @GetMapping
    public List<ChatMessageResponse> list(@RequestParam(required = false) String limit) {
        return chatService.list(CurrentUser.id(), limit);
    }

    /** #64: luôn 204, kể cả khi không có tin nào. */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clear() {
        chatService.clear(CurrentUser.id());
    }
}
