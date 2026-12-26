package com.dropshipassistant.backend.entity.enums;

public enum UserStatus {
    ACTIVE,
    LOCKED,
    /** V2.4 dòng 20: tài khoản đã tự xóa (ẩn danh hóa). Không đăng nhập, không hiện trong #37, không tính vào #43 users.total. */
    DELETED
}
