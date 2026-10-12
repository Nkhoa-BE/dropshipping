package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.auth.LoginRequest;
import com.dropshipassistant.backend.dto.auth.LoginResponse;
import com.dropshipassistant.backend.dto.auth.RegisterRequest;
import com.dropshipassistant.backend.dto.auth.RegisterResponse;
import com.dropshipassistant.backend.dto.auth.UserSummary;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final String INVALID_CREDENTIALS = "Email hoặc mật khẩu không đúng";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    // Hash BCrypt của một chuỗi ngẫu nhiên, chỉ dùng để cân bằng thời gian xử lý khi email không tồn tại
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmail(email)) {
            throw BusinessException.conflict("Email đã được sử dụng");
        }

        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .role(UserRole.USER)
                .status(UserStatus.ACTIVE)
                .build();
        User saved = userRepository.save(user);

        return new RegisterResponse(saved.getId(), saved.getEmail(), saved.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        Optional<User> found = userRepository.findByEmail(email);

        if (found.isEmpty()) {
            // Vẫn chạy BCrypt để thời gian phản hồi tương đương trường hợp sai mật khẩu
            passwordEncoder.matches(request.password(), dummyHash);
            throw new BusinessException(ErrorCode.UNAUTHORIZED, INVALID_CREDENTIALS);
        }

        User user = found.get();
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, INVALID_CREDENTIALS);
        }
        if (user.getStatus() == UserStatus.LOCKED) {
            throw new BusinessException(ErrorCode.ACCOUNT_LOCKED, "Tài khoản đã bị khóa");
        }

        String token = jwtService.generateToken(user.getId());
        return new LoginResponse(
                token,
                "Bearer",
                jwtService.getExpirationSeconds(),
                new UserSummary(user.getId(), user.getEmail(), user.getRole())
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

}
