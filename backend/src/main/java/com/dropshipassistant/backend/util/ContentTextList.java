package com.dropshipassistant.backend.util;

import java.util.Arrays;
import java.util.List;

/**
 * Chuyển keywords/hashtags giữa chuỗi lưu trong bảng contents và mảng trong JSON.
 * Contract C.2, A.11: phần tử không chứa dấu phẩy, không rỗng; Backend lưu dạng chuỗi phân cách dấu phẩy.
 * Dùng ở DTO Content (đọc ra) và ở service (ghi vào, gửi sang AI) nên đặt ở util thay vì trong service.
 */
public final class ContentTextList {

    private static final String SEPARATOR = ",";

    private ContentTextList() {
    }

    /** null/rỗng → []; bỏ khoảng trắng hai đầu và phần tử rỗng ("a, ,b" → [a, b]). */
    public static List<String> split(String stored) {
        if (stored == null || stored.isBlank()) {
            return List.of();
        }
        return Arrays.stream(stored.split(SEPARATOR))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    /**
     * null/[] → null (cột cho phép NULL). Phần tử đã được kiểm tra không rỗng, không chứa dấu phẩy
     * (A.11) trước khi gọi, nên split(join(x)) luôn trả lại đúng x sau khi bỏ khoảng trắng hai đầu.
     */
    public static String join(List<String> items) {
        if (items == null || items.isEmpty()) {
            return null;
        }
        return String.join(SEPARATOR, items.stream().map(String::trim).toList());
    }
}
