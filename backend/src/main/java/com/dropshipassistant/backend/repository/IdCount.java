package com.dropshipassistant.backend.repository;

/** Một dòng kết quả GROUP BY: id (sản phẩm hoặc nhà cung cấp) và số lượng. Projection theo alias. */
public interface IdCount {

    Long getId();

    Long getTotal();
}
