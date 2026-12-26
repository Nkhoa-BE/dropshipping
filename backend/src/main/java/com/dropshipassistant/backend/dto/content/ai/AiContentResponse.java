package com.dropshipassistant.backend.dto.content.ai;

import java.util.List;

/**
 * Response từ AI Service: POST /content/generate (Contract C.2).
 * Kiểm tra bằng bộ quy tắc của ContentRequest (bước 5b); missingInfo tùy chọn, không lưu.
 */
public record AiContentResponse(
        String title,
        String description,
        List<String> keywords,
        List<String> hashtags,
        List<String> missingInfo
) {
}
