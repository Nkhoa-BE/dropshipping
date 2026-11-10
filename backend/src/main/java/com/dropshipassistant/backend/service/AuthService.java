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
import com.dropshipassistant.backend.security.LoginAttemptLimiter;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final String INVALID_CREDENTIALS = "Email hoặc mật khẩu không đúng";
    public static final String LOGIN_KEY_PREFIX = "login:";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LoginAttemptLimiter attemptLimiter;

    // Hash BCrypt của một chuỗi ngẫu nhiên, chỉ dùng để cân bằng thời gian xử lý khi email không tồn tại
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       LoginAttemptLimiter attemptLimiter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.attemptLimiter = attemptLimiter;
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

    /**
     * #2. V2.4 dòng 18: sai quá 5 lần trong 15 phút (theo email) → 429 TOO_MANY_ATTEMPTS, kiểm tra TRƯỚC
     * khi so mật khẩu nên đoán đúng trong lúc bị chặn cũng không vào được. Đăng nhập đúng thì xóa đếm.
     * Email không tồn tại cũng bị đếm, để 429 không tiết lộ email nào đã đăng ký.
     */
    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        String key = LOGIN_KEY_PREFIX + email;
        attemptLimiter.checkAllowed(key);

        Optional<User> found = userRepository.findByEmail(email);
        if (found.isEmpty()) {
            // Vẫn chạy BCrypt để thời gian phản hồi tương đương trường hợp sai mật khẩu
            passwordEncoder.matches(request.password(), dummyHash);
            attemptLimiter.recordFailure(key);
            throw new BusinessException(ErrorCode.UNAUTHORIZED, INVALID_CREDENTIALS);
        }

        User user = found.get();
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            attemptLimiter.recordFailure(key);
            throw new BusinessException(ErrorCode.UNAUTHORIZED, INVALID_CREDENTIALS);
        }
        attemptLimiter.reset(key);
        if (user.getStatus() == UserStatus.LOCKED) {
            throw new BusinessException(ErrorCode.ACCOUNT_LOCKED, "Tài khoản đã bị khóa");
        }
        return issueToken(user);
    }

    /** Dùng chung cho #2 và #47 (đăng nhập Google): cùng định dạng LoginResponse. */
    public LoginResponse issueToken(User user) {
        String token = jwtService.generateToken(user.getId());
        return new LoginResponse(
                token,
                "Bearer",
                jwtService.getExpirationSeconds(),
                new UserSummary(user.getId(), user.getEmail(), user.getRole())
        );
    }

    public static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
