package com.dropshipassistant.backend.dto.research;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Một sản phẩm tham chiếu tương tự (Contract C.1). Dùng chung cho phản hồi AI và dữ liệu lưu
 * vào product_analyses.similar_products.
 * referenceId là chuỗi (pid của CJ, 19 chữ số); similarityScore thang 0–1, dùng Double vì chỉ lưu và hiển thị,
 * không tính toán tiền tệ. Dùng kiểu bao để phân biệt "thiếu" (null) với 0 khi kiểm tra.
 * nameVi (V2.11 dòng 6, tùy chọn): tên tiếng Việt chỉ để hiển thị. Contract ghi Backend KHÔNG kiểm và lưu nguyên,
 * nên khai báo Object: AI trả số, object hay mảng thì vẫn đọc được và ghi lại đúng như vậy; khai báo String thì
 * Jackson không đọc được object/mảng và cả lượt chấm thành 502. Frontend chỉ hiện nameVi khi là chuỗi khác rỗng.
 * NON_NULL: AI không trả nameVi thì cột JSON không tự thêm khóa "nameVi": null (lưu đúng như AI trả).
 */
public record SimilarProduct(
        String referenceId,
        String name,
        @JsonInclude(JsonInclude.Include.NON_NULL) Object nameVi,
        Double similarityScore
) {
    /** Sản phẩm tương tự không có tên tiếng Việt (AI Service chưa trả nameVi). */
    public SimilarProduct(String referenceId, String name, Double similarityScore) {
        this(referenceId, name, null, similarityScore);
    }
}
