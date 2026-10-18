package com.dropshipassistant.backend.repository;

import java.math.BigDecimal;

public interface ProductAmount {

    Long getProductId();

    BigDecimal getTotal();
}
