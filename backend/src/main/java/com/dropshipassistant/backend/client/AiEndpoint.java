package com.dropshipassistant.backend.client;

import com.dropshipassistant.backend.entity.enums.AiFeature;

/**
 * Năm Internal API của AI Service (Contract mục B), kèm chức năng tương ứng để ghi ai_usage_logs.
 */
public enum AiEndpoint {

    RESEARCH_SCORE("/research/score", AiFeature.PRODUCT_RESEARCH),
    CONTENT_GENERATE("/content/generate", AiFeature.CONTENT_GENERATION),
    COMPLIANCE_CHECK("/compliance/check", AiFeature.COMPLIANCE_CHECK),
    /** V2.13 C.4: Gợi ý sửa, chờ 60 giây như /content/generate. */
    COMPLIANCE_SUGGEST("/compliance/suggest", AiFeature.COMPLIANCE_SUGGEST),
    /** V2.15 C.5: chatbot hỏi đáp, chờ 60 giây. 422 INVALID_INPUT → 502 (dữ liệu Backend gửi sai), 503 → 503. */
    CHAT("/chat", AiFeature.CHATBOT);

    private final String path;
    private final AiFeature feature;

    AiEndpoint(String path, AiFeature feature) {
        this.path = path;
        this.feature = feature;
    }

    public String path() {
        return path;
    }

    public AiFeature feature() {
        return feature;
    }
}
