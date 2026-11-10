package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.auth.LoginRequest;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.LoginAttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** #2 với giới hạn đăng nhập (V2.4 dòng 18): sai thì đếm, đúng thì xóa đếm, bị chặn thì không so mật khẩu. */
class AuthServiceLoginLimitTest {

    private UserRepository userRepository;
    private PasswordEncoder encoder;
    private JwtService jwtService;
    private LoginAttemptLimiter limiter;
    private AuthService service;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        encoder = mock(PasswordEncoder.class);
        jwtService = mock(JwtService.class);
        limiter = mock(LoginAttemptLimiter.class);
        when(encoder.encode(anyString())).thenReturn("dummy");
        when(jwtService.generateToken(any())).thenReturn("jwt");
        service = new AuthService(userRepository, encoder, jwtService, limiter);
        when(userRepository.findByEmail("a@b.vn")).thenReturn(Optional.of(User.builder().id(1L).email("a@b.vn")
                .passwordHash("hash").role(UserRole.USER).status(UserStatus.ACTIVE).build()));
    }

    @Test
    void wrongPassword_recordsFailure_401() {
        when(encoder.matches("sai", "hash")).thenReturn(false);

        assertThatThrownBy(() -> service.login(new LoginRequest(" A@B.vn ", "sai")))
                .extracting("errorCode").isEqualTo(ErrorCode.UNAUTHORIZED);
        verify(limiter).checkAllowed("login:a@b.vn");
        verify(limiter).recordFailure("login:a@b.vn");
    }

    @Test
    void unknownEmail_alsoCounted() {
        when(userRepository.findByEmail("x@b.vn")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.login(new LoginRequest("x@b.vn", "abc12345")))
                .extracting("errorCode").isEqualTo(ErrorCode.UNAUTHORIZED);
        verify(limiter).recordFailure("login:x@b.vn");
    }

    @Test
    void correctPassword_resetsCount() {
        when(encoder.matches("dung123", "hash")).thenReturn(true);

        assertThat(service.login(new LoginRequest("a@b.vn", "dung123")).accessToken()).isEqualTo("jwt");
        verify(limiter).reset("login:a@b.vn");
        verify(limiter, never()).recordFailure(any());
    }

    @Test
    void blocked_429_withoutCheckingPassword() {
        org.mockito.Mockito.doThrow(new com.dropshipassistant.backend.exception.BusinessException(
                ErrorCode.TOO_MANY_ATTEMPTS, "chặn")).when(limiter).checkAllowed("login:a@b.vn");

        assertThatThrownBy(() -> service.login(new LoginRequest("a@b.vn", "dung123")))
                .extracting("errorCode").isEqualTo(ErrorCode.TOO_MANY_ATTEMPTS);
        verify(encoder, never()).matches("dung123", "hash");
    }
}
