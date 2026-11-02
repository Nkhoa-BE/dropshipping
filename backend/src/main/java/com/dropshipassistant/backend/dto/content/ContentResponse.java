package com.dropshipassistant.backend.dto.content;

import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.enums.ContentStatus;
import com.dropshipassistant.backend.util.ContentTextList;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Response chung #19–#24 (Contract A.11). keywords/hashtags luôn là mảng.
 * missingInfo chỉ có ở #19: các API khác để null và không xuất ra JSON (NON_NULL chỉ áp cho trường này).
 */
public record ContentResponse(
        Long id,
        Long productId,
        String title,
        String description,
        List<String> keywords,
        List<String> hashtags,
        ContentStatus status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<String> missingInfo
) {
    /** #20–#24. */
    public static ContentResponse from(Content content) {
        return from(content, null);
    }

    /** #19: missingInfo lấy từ AI Service, không lưu DB; null thì trả []. */
    public static ContentResponse from(Content content, List<String> missingInfo) {
        return new ContentResponse(
                content.getId(),
                content.getProduct().getId(),
                content.getTitle(),
                content.getDescription(),
                ContentTextList.split(content.getKeywords()),
                ContentTextList.split(content.getHashtags()),
                content.getStatus(),
                content.getCreatedAt(),
                content.getUpdatedAt(),
                missingInfo);
    }
}
