package com.dropshipassistant.backend.dto.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * #62 (Contract V2.15, A.13). message bỏ khoảng trắng hai đầu TRƯỚC khi kiểm 1..1000 ký tự (cùng cách
 * ProfileUpdateRequest chuẩn hóa), để "  câu hỏi  " dài 1000 ký tự sau khi bỏ khoảng trắng vẫn hợp lệ.
 * Ép kiểu giữ như các API hiện có (Jackson): "productId": "15" vẫn nhận, "abc" → 400.
 */
public record ChatMessageRequest(

        @NotBlank(message = "Câu hỏi không được để trống")
        @Size(max = 1000, message = "Câu hỏi tối đa 1000 ký tự")
        String message,

        @Positive(message = "Mã sản phẩm phải là số nguyên dương")
        Long productId
) {
    public ChatMessageRequest {
        message = message == null ? null : message.strip();
    }
}
