package com.dropshipassistant.backend.entity.enums;

public enum AiFeature {
    PRODUCT_RESEARCH,
    CONTENT_GENERATION,
    COMPLIANCE_CHECK,
    /** V2.13 #61: Gợi ý sửa (POST /compliance/suggest). Đứng cuối để #43 trả đúng thứ tự Contract. */
    COMPLIANCE_SUGGEST
}
