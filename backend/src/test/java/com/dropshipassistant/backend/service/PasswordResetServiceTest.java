package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.PasswordResetToken;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.PasswordResetTokenRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.LoginAttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** #45, #46 (V2.4 dòng 19): không lộ email, token chỉ lưu hash, hết hạn 15 phút, dùng 1 lần, cờ tắt → 404. */
class PasswordResetServiceTest {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-11-10T01:00:00Z"), ZONE);
    private static final LocalDateTime NOW = LocalDateTime.now(CLOCK);

    private UserRepository userRepository;
    private PasswordResetTokenRepository tokenRepository;
    private PasswordEncoder encoder;
    private LoginAttemptLimiter limiter;
    private JavaMailSender mailSender;
    private PasswordResetService service;
    private User user;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        tokenRepository = mock(PasswordResetTokenRepository.class);
        encoder = mock(PasswordEncoder.class);
        limiter = mock(LoginAttemptLimiter.class);
        mailSender = mock(JavaMailSender.class);
        ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(mailSender);
        service = new PasswordResetService(userRepository, tokenRepository, encoder, limiter, provider,
                true, 15, "http://localhost:3000/", "noreply@test.vn", CLOCK);
        user = User.builder().id(3L).email("a@b.vn").passwordHash("old").status(UserStatus.ACTIVE).build();
    }

    @Test
    void request_existingEmail_savesHashedToken_andMailsLink() {
        when(userRepository.findByEmail("a@b.vn")).thenReturn(Optional.of(user));

        service.requestReset(" A@B.vn ");

        verify(tokenRepository).invalidateUnused(3L, NOW);
        ArgumentCaptor<PasswordResetToken> saved = ArgumentCaptor.forClass(PasswordResetToken.class);
        verify(tokenRepository).save(saved.capture());
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(NOW.plusMinutes(15));

        ArgumentCaptor<SimpleMailMessage> mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(mail.capture());
        assertThat(mail.getValue().getTo()).containsExactly("a@b.vn");
        String text = mail.getValue().getText();
        String rawToken = text.substring(text.indexOf("token=") + 6).trim().split("\\s")[0];
        // CSDL chỉ có hash; hash của token trong link khớp với hash đã lưu
        assertThat(saved.getValue().getTokenHash()).isEqualTo(PasswordResetService.sha256(rawToken)).isNotEqualTo(rawToken);
        assertThat(text).contains("http://localhost:3000/reset-password?token=");
        verify(limiter).checkAllowed("reset:a@b.vn");
    }

    @Test
    void request_unknownEmail_noTokenNoMail_noError() {
        when(userRepository.findByEmail("x@b.vn")).thenReturn(Optional.empty());

        service.requestReset("x@b.vn");

        verify(tokenRepository, never()).save(any());
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void reset_validToken_changesPassword_marksUsed() {
        PasswordResetToken token = PasswordResetToken.builder().user(user).tokenHash(PasswordResetService.sha256("t1"))
                .expiresAt(NOW.plusMinutes(5)).build();
        when(tokenRepository.findByTokenHash(PasswordResetService.sha256("t1"))).thenReturn(Optional.of(token));
        when(encoder.encode("moi12345")).thenReturn("newhash");

        service.resetPassword("t1", "moi12345");

        assertThat(user.getPasswordHash()).isEqualTo("newhash");
        assertThat(token.getUsedAt()).isEqualTo(NOW);
        verify(limiter).reset("login:a@b.vn");
    }

    @Test
    void reset_expiredOrUsedOrUnknown_400() {
        PasswordResetToken expired = PasswordResetToken.builder().user(user).expiresAt(NOW.minusSeconds(1)).build();
        PasswordResetToken used = PasswordResetToken.builder().user(user).expiresAt(NOW.plusMinutes(5)).usedAt(NOW).build();
        when(tokenRepository.findByTokenHash(PasswordResetService.sha256("het-han"))).thenReturn(Optional.of(expired));
        when(tokenRepository.findByTokenHash(PasswordResetService.sha256("da-dung"))).thenReturn(Optional.of(used));
        when(tokenRepository.findByTokenHash(PasswordResetService.sha256("khong-co"))).thenReturn(Optional.empty());

        for (String t : new String[]{"het-han", "da-dung", "khong-co"}) {
            assertThatThrownBy(() -> service.resetPassword(t, "moi12345"))
                    .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATE);
        }
        assertThat(user.getPasswordHash()).isEqualTo("old");
    }

    @SuppressWarnings("unchecked")
    @Test
    void disabled_404() {
        PasswordResetService off = new PasswordResetService(userRepository, tokenRepository, encoder, limiter,
                mock(ObjectProvider.class), false, 15, "http://localhost:3000", "", CLOCK);

        assertThatThrownBy(() -> off.requestReset("a@b.vn")).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        assertThatThrownBy(() -> off.resetPassword("t", "moi12345")).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }
}
