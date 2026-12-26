package com.dropshipassistant.backend.repository;

/** Bản nội dung SẴN SÀNG mới nhất của một sản phẩm (ContentRepository.findLatestReadyByUser). */
public interface ProductReadyContent {

    Long getProductId();

    Long getContentId();
}
