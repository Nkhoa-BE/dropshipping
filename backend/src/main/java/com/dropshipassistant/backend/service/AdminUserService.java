package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.admin.AdminUserResponse;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * API #37–#39 (Contract A.9). Khóa có hiệu lực ngay ở request kế tiếp vì DatabaseJwtAuthenticationConverter
 * đọc status từ CSDL mỗi request; service này chỉ cần đổi cột status.
 */
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepository;

    /** #37: status null → tất cả tài khoản (gồm Admin), trừ tài khoản đã xóa (V2.4 dòng 20). */
    @Transactional(readOnly = true)
    public List<AdminUserResponse> findAll(UserStatus status) {
        List<User> users = status == null
                ? userRepository.findByStatusNotOrderByCreatedAtDescIdDesc(UserStatus.DELETED)
                : userRepository.findByStatusOrderByCreatedAtDescIdDesc(status);
        return users.stream().map(AdminUserResponse::from).toList();
    }

    /** #38. Đã LOCKED → 200, giữ nguyên (idempotent). Tài khoản Admin (kể cả tự khóa mình) → 400 INVALID_STATE. */
    @Transactional
    public AdminUserResponse lock(Long userId) {
        User user = getUser(userId);
        if (user.getRole() == UserRole.ADMIN) {
            throw BusinessException.invalidState("Không thể khóa tài khoản Admin");
        }
        return setStatus(user, UserStatus.LOCKED);
    }

    /** #39. Đã ACTIVE → 200, giữ nguyên (idempotent). */
    @Transactional
    public AdminUserResponse unlock(Long userId) {
        return setStatus(getUser(userId), UserStatus.ACTIVE);
    }

    /** Chỉ ghi khi trạng thái thật sự đổi, để gọi lặp lại không làm đổi updated_at. */
    private AdminUserResponse setStatus(User user, UserStatus target) {
        if (user.getStatus() != target) {
            user.setStatus(target);
            user = userRepository.saveAndFlush(user);
        }
        return AdminUserResponse.from(user);
    }

    private User getUser(Long userId) {
        // Tài khoản đã xóa coi như không tồn tại: không khóa/mở khóa được (V2.4 dòng 20)
        return userRepository.findById(userId)
                .filter(u -> u.getStatus() != UserStatus.DELETED)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy người dùng"));
    }
}
