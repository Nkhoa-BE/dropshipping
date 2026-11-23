package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.account.ProfileResponse;
import com.dropshipassistant.backend.dto.account.ProfileUpdateRequest;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * API #59, #60 (Contract V2.9, A.1.7): thông tin cá nhân của chính người gọi (USER hoặc ADMIN).
 * userId luôn lấy từ token (CurrentUser), không có {id} trên URL nên không thao tác được tài khoản khác.
 */
@Service
@RequiredArgsConstructor
public class ProfileService {

    private final UserRepository userRepository;

    /** #59. */
    @Transactional(readOnly = true)
    public ProfileResponse get(Long userId) {
        return ProfileResponse.from(getUser(userId));
    }

    /**
     * #60: PUT thay thế toàn bộ 3 trường (null khi không gửi). Chỉ gán fullName, phone, shopName;
     * email, role, status không bao giờ bị đổi ở đây. Giá trị đã được ProfileUpdateRequest chuẩn hóa và kiểm tra.
     */
    @Transactional
    public ProfileResponse update(Long userId, ProfileUpdateRequest request) {
        User user = getUser(userId);
        user.setFullName(request.fullName());
        user.setPhone(request.phone());
        user.setShopName(request.shopName());
        return ProfileResponse.from(userRepository.saveAndFlush(user));
    }

    private User getUser(Long userId) {
        // Thực tế không xảy ra: DatabaseJwtAuthenticationConverter đã trả 401 khi tài khoản không tồn tại
        return userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy tài khoản"));
    }
}
