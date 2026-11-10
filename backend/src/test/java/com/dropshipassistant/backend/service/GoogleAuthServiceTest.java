package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.auth.LoginResponse;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** #47 (V2.4 dòng 21): gộp theo email đã xác minh, tạo mới nếu chưa có, chặn email chưa xác minh / token sai / bị khóa. */
class GoogleAuthServiceTest {

    private UserRepository userRepository;
    private PasswordEncoder encoder;
    private AuthService authService;
    private JwtDecoder decoder;
    private GoogleAuthService service;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        encoder = mock(PasswordEncoder.class);
        authService = mock(AuthService.class);
        decoder = mock(JwtDecoder.class);
        when(authService.issueToken(any())).thenReturn(new LoginResponse("jwt", "Bearer", 1800, null));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(encoder.encode(anyString())).thenReturn("random-hash");
        service = new GoogleAuthService(userRepository, encoder, authService, true, "client-1", decoder);
    }

    private void token(String email, Object verified) {
        Jwt jwt = Jwt.withTokenValue("id-token").header("alg", "RS256")
                .claim("email", email).claim("email_verified", verified)
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300)).build();
        when(decoder.decode("id-token")).thenReturn(jwt);
    }

    @Test
    void existingEmail_mergesIntoThatAccount() {
        token("A@B.vn", true);
        User existing = User.builder().id(4L).email("a@b.vn").role(UserRole.USER).status(UserStatus.ACTIVE).build();
        when(userRepository.findByEmail("a@b.vn")).thenReturn(Optional.of(existing));

        service.login("id-token");

        verify(authService).issueToken(existing);
        verify(userRepository, never()).save(any());
    }

    @Test
    void newEmail_createsUserWithRandomPassword() {
        token("new@b.vn", "true");
        when(userRepository.findByEmail("new@b.vn")).thenReturn(Optional.empty());

        service.login("id-token");

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertThat(saved.getValue().getEmail()).isEqualTo("new@b.vn");
        assertThat(saved.getValue().getRole()).isEqualTo(UserRole.USER);
        assertThat(saved.getValue().getPasswordHash()).isEqualTo("random-hash");
    }

    @Test
    void unverifiedEmail_401_noMerge() {
        token("a@b.vn", false);

        assertThatThrownBy(() -> service.login("id-token")).extracting("errorCode").isEqualTo(ErrorCode.UNAUTHORIZED);
        verify(userRepository, never()).findByEmail(anyString());
    }

    @Test
    void invalidToken_401() {
        when(decoder.decode("bad")).thenThrow(new BadJwtException("sai chữ ký"));

        assertThatThrownBy(() -> service.login("bad")).extracting("errorCode").isEqualTo(ErrorCode.UNAUTHORIZED);
    }

    @Test
    void lockedAccount_403() {
        token("a@b.vn", true);
        when(userRepository.findByEmail("a@b.vn")).thenReturn(Optional.of(
                User.builder().id(4L).email("a@b.vn").role(UserRole.USER).status(UserStatus.LOCKED).build()));

        assertThatThrownBy(() -> service.login("id-token")).extracting("errorCode").isEqualTo(ErrorCode.ACCOUNT_LOCKED);
    }

    @Test
    void disabledOrNoClientId_404() {
        GoogleAuthService noId = new GoogleAuthService(userRepository, encoder, authService, true, " ", decoder);

        assertThat(noId.isEnabled()).isFalse();
        assertThat(noId.clientId()).isNull();
        assertThatThrownBy(() -> noId.login("id-token")).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }
}
