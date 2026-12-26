package com.dropshipassistant.backend.util;

import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;

/**
 * Đọc tham số query tùy chọn đúng theo Contract thay vì bộ chuyển kiểu mặc định của Spring:
 * Spring nhận Boolean "yes/no/on/off/1/0" (không phân biệt hoa thường) và nhận mọi hằng của enum
 * (kể cả UserStatus.DELETED), trong khi Contract A.5, A.9 chỉ cho "true"/"false" và ACTIVE/LOCKED.
 * Sai → 400 VALIDATION_ERROR cùng thông báo với lỗi sai kiểu tham số của GlobalExceptionHandler.
 * Không truyền hoặc chuỗi rỗng/chỉ khoảng trắng → null (không lọc), giữ như bộ chuyển kiểu cũ.
 */
public final class QueryParams {

    private QueryParams() {
    }

    /** #40, #53 ?active: chỉ "true" hoặc "false" (chữ thường). */
    public static Boolean optionalBoolean(String value, String name) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return switch (value) {
            case "true" -> Boolean.TRUE;
            case "false" -> Boolean.FALSE;
            default -> throw invalid(name);
        };
    }

    /** #37 ?status: chỉ ACTIVE hoặc LOCKED (chữ hoa); DELETED không phải giá trị lọc hợp lệ. */
    public static UserStatus optionalUserStatusFilter(String value, String name) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return switch (value) {
            case "ACTIVE" -> UserStatus.ACTIVE;
            case "LOCKED" -> UserStatus.LOCKED;
            default -> throw invalid(name);
        };
    }

    private static BusinessException invalid(String name) {
        return new BusinessException(ErrorCode.VALIDATION_ERROR, "Tham số '" + name + "' không hợp lệ");
    }
}
