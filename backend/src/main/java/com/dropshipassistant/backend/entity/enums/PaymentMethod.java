package com.dropshipassistant.backend.entity.enums;

/**
 * Phương thức thanh toán nhà cung cấp chấp nhận (Contract V2.6, A.5). Lưu tên hằng trong mảng JSON
 * {@code suppliers.payment_methods}.
 * Dùng enum thay chuỗi tự do để Frontend hiển thị nhãn tiếng Việt cố định và lọc được; giá trị lạ trong request
 * bị Jackson từ chối (400) thay vì lưu sai chính tả. Thêm phương thức mới chỉ cần thêm hằng, không đổi cột.
 */
public enum PaymentMethod {
    /** Chuyển khoản ngân hàng. */
    BANK_TRANSFER,
    /** Tiền mặt. */
    CASH,
    /** Thư tín dụng (Letter of Credit). */
    LC,
    /** Thanh toán khi nhận hàng. */
    COD
}
