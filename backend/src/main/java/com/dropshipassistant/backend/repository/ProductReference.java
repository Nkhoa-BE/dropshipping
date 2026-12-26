package com.dropshipassistant.backend.repository;

/** Projection cho #49: sản phẩm của người dùng được tạo từ kho (referenceId → id sản phẩm). */
public interface ProductReference {

    String getReferenceId();

    Long getProductId();
}
