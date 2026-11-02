package com.dropshipassistant.backend.dto.research;

/**
 * Một sản phẩm tham chiếu tương tự (Contract C.1). Dùng chung cho phản hồi AI và dữ liệu lưu
 * vào product_analyses.similar_products.
 * referenceId là chuỗi (pid của CJ, 19 chữ số); similarityScore thang 0–1, dùng Double vì chỉ lưu và hiển thị,
 * không tính toán tiền tệ. Dùng kiểu bao để phân biệt "thiếu" (null) với 0 khi kiểm tra.
 */
public record SimilarProduct(
        String referenceId,
        String name,
        Double similarityScore
) {
}
