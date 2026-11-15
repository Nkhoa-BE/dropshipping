package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.LoginAttemptLimiter;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * #48 xóa tài khoản bằng ẩn danh hóa (Contract V2.4 dòng 20, quyền xóa dữ liệu theo Nghị định 13/2023).
 * - Xóa hẳn toàn bộ dữ liệu kinh doanh: lịch sử kiểm tra, nội dung, chi phí, doanh thu, kết quả phân tích,
 *   liên kết nguồn, sản phẩm, token đặt lại mật khẩu.
 * - V2.6: KHÔNG xóa nhà cung cấp nào: nhà cung cấp là dữ liệu hệ thống dùng chung do Admin quản lý, người bán
 *   khác vẫn đang gắn. Chỉ xóa liên kết nguồn hàng của sản phẩm thuộc tài khoản này.
 * - Giữ dòng users nhưng xóa thông tin định danh: email → deleted-<id>@local (giải phóng email gốc để đăng ký lại),
 *   mật khẩu → hash của chuỗi ngẫu nhiên, status → DELETED. Nhờ vậy ai_usage_logs (khóa ngoại tới users)
 *   và số liệu #43 aiUsage vẫn đúng mà không còn dữ liệu cá nhân.
 * Xóa bằng câu JPQL theo thứ tự con → cha trong một giao dịch: lỗi giữa chừng thì không xóa gì.
 */
@Service
public class AccountService {

    private static final String DELETE_KEY_PREFIX = "delete:";

    /** Thứ tự xóa: bảng con trước bảng cha để không vi phạm khóa ngoại. */
    private static final List<String> DELETE_STATEMENTS = List.of(
            "DELETE FROM ComplianceCheck cc WHERE cc.content.id IN "
                    + "(SELECT c.id FROM Content c WHERE c.product.user.id = :userId)",
            "DELETE FROM Content c WHERE c.product.id IN (SELECT p.id FROM Product p WHERE p.user.id = :userId)",
            "DELETE FROM Cost x WHERE x.product.id IN (SELECT p.id FROM Product p WHERE p.user.id = :userId)",
            "DELETE FROM Revenue x WHERE x.product.id IN (SELECT p.id FROM Product p WHERE p.user.id = :userId)",
            "DELETE FROM ProductAnalysis a WHERE a.product.id IN (SELECT p.id FROM Product p WHERE p.user.id = :userId)",
            "DELETE FROM ProductSupplier ps WHERE ps.product.id IN (SELECT p.id FROM Product p WHERE p.user.id = :userId)",
            "DELETE FROM Product p WHERE p.user.id = :userId",
            "DELETE FROM PasswordResetToken t WHERE t.user.id = :userId"
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptLimiter attemptLimiter;

    @PersistenceContext
    private EntityManager entityManager;

    public AccountService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                          LoginAttemptLimiter attemptLimiter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.attemptLimiter = attemptLimiter;
    }

    /** Dùng trong test để gắn EntityManager giả. */
    void setEntityManager(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Transactional
    public void delete(Long userId, String password) {
        User user = userRepository.findById(userId)
                .filter(u -> u.getStatus() != UserStatus.DELETED)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy tài khoản"));
        if (user.getRole() == UserRole.ADMIN) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Tài khoản Admin không tự xóa được");
        }

        // Nhập lại mật khẩu; sai quá 5 lần/15 phút → 429 (chặn dò mật khẩu bằng token bị lộ)
        String key = DELETE_KEY_PREFIX + userId;
        attemptLimiter.checkAllowed(key);
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            attemptLimiter.recordFailure(key);
            // 400 chứ không 401: 401 làm Frontend đăng xuất người dùng
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Mật khẩu không đúng");
        }
        attemptLimiter.reset(key);

        for (String jpql : DELETE_STATEMENTS) {
            entityManager.createQuery(jpql).setParameter("userId", userId).executeUpdate();
        }

        String oldEmail = user.getEmail();
        user.setEmail("deleted-" + userId + "@local");
        user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        user.setStatus(UserStatus.DELETED);
        userRepository.save(user);
        attemptLimiter.reset(AuthService.LOGIN_KEY_PREFIX + oldEmail);
    }
}
