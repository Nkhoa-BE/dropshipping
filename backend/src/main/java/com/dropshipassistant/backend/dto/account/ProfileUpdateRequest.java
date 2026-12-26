package com.dropshipassistant.backend.dto.account;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request #60 PUT /api/account/profile (Contract V2.9, A.1.7). PUT thay thế toàn bộ: trường không gửi → null.
 *
 * Chỉ khai báo 3 trường được sửa. email, role, status, id, createdAt (và mọi key khác) gửi kèm bị Jackson bỏ qua
 * vì Spring Boot tắt FAIL_ON_UNKNOWN_PROPERTIES — đúng lựa chọn "bỏ qua, không báo 400" của Contract.
 *
 * Constructor chuẩn hóa TRƯỚC khi Bean Validation chạy (Jackson tạo record qua constructor này, @Valid kiểm tra
 * sau): bỏ khoảng trắng hai đầu, rỗng/chỉ khoảng trắng → null. Nhờ vậy giới hạn 100 ký tự tính trên giá trị đã bỏ
 * khoảng trắng, và "  " được coi là không nhập. Khoảng trắng GIỮA số điện thoại ("0912 345 678") vẫn sai → 400.
 */
public record ProfileUpdateRequest(

        @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
        String fullName,

        @Pattern(regexp = "^\\+?[0-9]{8,19}$",
                message = "Số điện thoại chỉ gồm 8–19 chữ số, có thể bắt đầu bằng dấu +")
        String phone,

        @Size(max = 100, message = "Tên cửa hàng tối đa 100 ký tự")
        String shopName
) {
    public ProfileUpdateRequest {
        fullName = normalize(fullName);
        phone = normalize(phone);
        shopName = normalize(shopName);
    }

    private static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
