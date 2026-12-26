package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.auth.LoginResponse;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * #47 đăng nhập bằng Google (Contract V2.4 dòng 21).
 * Frontend dùng Google Identity Services lấy ID token (JWT do Google ký) rồi gửi lên; Backend tự xác minh:
 * chữ ký theo khóa công khai của Google (JWKS), iss là Google, aud đúng Client ID của hệ thống, còn hạn,
 * và email_verified = true. Không cần thư viện Google riêng: dùng NimbusJwtDecoder sẵn có của oauth2-resource-server.
 * - Email đã có tài khoản → đăng nhập vào đúng tài khoản đó (gộp), CHỈ khi Google xác nhận email (chống chiếm tài khoản).
 * - Chưa có → tạo tài khoản USER mới; mật khẩu là chuỗi ngẫu nhiên không ai biết (đặt mật khẩu qua #45 nếu cần).
 * - Tắt bằng app.features.google-login=false hoặc chưa cấu hình Client ID → 404.
 */
@Slf4j
@Service
public class GoogleAuthService {

    private static final String GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs";
    private static final Set<String> GOOGLE_ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final boolean enabled;
    private final String clientId;
    private volatile JwtDecoder decoder;

    @Autowired
    public GoogleAuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, AuthService authService,
                             @Value("${app.features.google-login:false}") boolean enabled,
                             @Value("${app.google.client-id:}") String clientId) {
        this(userRepository, passwordEncoder, authService, enabled, clientId, null);
    }

    GoogleAuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, AuthService authService,
                      boolean enabled, String clientId, JwtDecoder decoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authService = authService;
        this.enabled = enabled;
        this.clientId = clientId == null ? "" : clientId.trim();
        this.decoder = decoder;
    }

    /** Bật khi cờ bật VÀ đã có Client ID (thiếu Client ID thì nút Google ở Frontend cũng không hoạt động). */
    public boolean isEnabled() {
        return enabled && !clientId.isEmpty();
    }

    public String clientId() {
        return isEnabled() ? clientId : null;
    }

    @Transactional
    public LoginResponse login(String idToken) {
        if (!isEnabled()) {
            throw BusinessException.notFound("Chức năng đăng nhập Google chưa được bật");
        }
        Jwt jwt;
        try {
            jwt = decoder().decode(idToken);
        } catch (JwtException ex) {
            log.warn("ID token Google không hợp lệ: {}", ex.getMessage());
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "Không xác minh được tài khoản Google, vui lòng thử lại");
        }

        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank() || !isTrue(jwt.getClaims().get("email_verified"))) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "Email Google chưa được xác minh, không thể đăng nhập");
        }
        email = AuthService.normalizeEmail(email);

        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            user = userRepository.save(User.builder()
                    .email(email)
                    .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                    .role(UserRole.USER)
                    .status(UserStatus.ACTIVE)
                    .build());
        } else if (user.getStatus() == UserStatus.LOCKED) {
            throw new BusinessException(ErrorCode.ACCOUNT_LOCKED, "Tài khoản đã bị khóa");
        } else if (user.getStatus() == UserStatus.DELETED) {
            // Không xảy ra vì email tài khoản đã xóa bị đổi thành deleted-<id>@local; giữ để an toàn
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "Tài khoản không tồn tại");
        }
        return authService.issueToken(user);
    }

    /** email_verified có thể là boolean hoặc chuỗi "true" tùy phiên bản token. */
    static boolean isTrue(Object value) {
        return Boolean.TRUE.equals(value) || "true".equals(value);
    }

    private JwtDecoder decoder() {
        JwtDecoder current = decoder;
        if (current == null) {
            synchronized (this) {
                if (decoder == null) {
                    NimbusJwtDecoder nimbus = NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWKS).build();
                    OAuth2TokenValidator<Jwt> issuer = jwt -> GOOGLE_ISSUERS.contains(jwt.getClaimAsString("iss"))
                            ? OAuth2TokenValidatorResult.success()
                            : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Sai issuer", null));
                    OAuth2TokenValidator<Jwt> audience = jwt -> {
                        List<String> aud = jwt.getAudience();
                        return aud != null && aud.contains(clientId)
                                ? OAuth2TokenValidatorResult.success()
                                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Sai audience", null));
                    };
                    nimbus.setJwtValidator(new DelegatingOAuth2TokenValidator<>(new JwtTimestampValidator(), issuer, audience));
                    decoder = nimbus;
                }
                current = decoder;
            }
        }
        return current;
    }
}
