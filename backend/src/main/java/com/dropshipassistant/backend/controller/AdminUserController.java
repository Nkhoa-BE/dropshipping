package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.admin.AdminUserResponse;
import com.dropshipassistant.backend.service.AdminUserService;
import com.dropshipassistant.backend.util.QueryParams;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API #37–#39 (Contract A.9). Quyền ADMIN do SecurityConfig áp cho /api/admin/**, nên controller
 * không kiểm tra vai trò lại. Không cần CurrentUser: Admin thao tác trên tài khoản người khác theo {id}.
 */
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

    private final AdminUserService adminUserService;

    /**
     * #37: ?status=ACTIVE|LOCKED (tùy chọn); giá trị khác, kể cả DELETED, → 400. Nhận String rồi tự đọc vì
     * bộ chuyển enum của Spring nhận cả UserStatus.DELETED.
     */
    @GetMapping
    public List<AdminUserResponse> findAll(@RequestParam(required = false) String status) {
        return adminUserService.findAll(QueryParams.optionalUserStatusFilter(status, "status"));
    }

    /** #38: PATCH vì chỉ đặt một thuộc tính (status) về giá trị đích. */
    @PatchMapping("/{id}/lock")
    public AdminUserResponse lock(@PathVariable Long id) {
        return adminUserService.lock(id);
    }

    /** #39. */
    @PatchMapping("/{id}/unlock")
    public AdminUserResponse unlock(@PathVariable Long id) {
        return adminUserService.unlock(id);
    }
}
