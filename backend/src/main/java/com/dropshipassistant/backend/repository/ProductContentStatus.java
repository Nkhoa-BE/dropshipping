package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.enums.ContentStatus;

/** Trạng thái nội dung mới nhất của một sản phẩm (ContentRepository.findLatestStatusByUser). */
public interface ProductContentStatus {

    Long getProductId();

    ContentStatus getStatus();
}
