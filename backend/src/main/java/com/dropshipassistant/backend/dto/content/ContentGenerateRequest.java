package com.dropshipassistant.backend.dto.content;

import jakarta.validation.constraints.Pattern;

/**
 * Request #19 (Contract A.11). Body không bắt buộc; contentType null = "generate".
 * Hiện chỉ chấp nhận "generate" (chờ chốt mục F.5). Thêm giá trị mới chỉ cần sửa regexp,
 * không đổi cấu trúc request.
 */
public record ContentGenerateRequest(

        @Pattern(regexp = "generate", message = "contentType hiện chỉ hỗ trợ giá trị 'generate'")
        String contentType
) {
    public static final String DEFAULT_TYPE = "generate";

    /** Dùng cả khi body vắng mặt: ContentGenerateRequest.typeOf(null) → "generate". */
    public static String typeOf(ContentGenerateRequest request) {
        return request == null || request.contentType() == null ? DEFAULT_TYPE : request.contentType();
    }
}
