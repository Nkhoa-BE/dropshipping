package com.dropshipassistant.backend.dto.compliance;

/**
 * Câu sửa cho một cảnh báo (Contract V2.13, C.4): thay đoạn start..end của văn bản gốc trong trường đó bằng text.
 * start, end tính theo code point (không phải chỉ số UTF-16 của Java/JavaScript); text = "" nghĩa là nên xóa đoạn đó.
 */
public record SuggestionItem(
        String text,
        int start,
        int end
) {
}
