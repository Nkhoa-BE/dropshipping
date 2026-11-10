package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.PasswordResetToken;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.PasswordResetTokenRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.LoginAttemptLimiter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

/**
 * #45 quên mật khẩu, #46 đặt lại mật khẩu (Contract V2.4 dòng 19).
 * - #45 luôn trả cùng một thông báo dù email có tồn tại hay không (không cho dò email đã đăng ký).
 * - Token 32 byte ngẫu nhiên (SecureRandom), gửi trong link email; CSDL chỉ lưu SHA-256 của nó.
 * - Hết hạn sau tokenMinutes phút, dùng 1 lần; yêu cầu mới làm vô hiệu link cũ.
 * - Tắt bằng app.features.password-reset=false → #45, #46 trả 404.
 */
@Slf4j
@Service
public class PasswordResetService {

    public static final String SENT_MESSAGE =
            "Nếu email đã đăng ký, hệ thống đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (kể cả thư rác).";
    static final String INVALID_LINK = "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn";
    private static final String RESET_KEY_PREFIX = "reset:";

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptLimiter attemptLimiter;
    private final ObjectProvider<JavaMailSender> mailSender;
    private final boolean enabled;
    private final long tokenMinutes;
    private final String frontendUrl;
    private final String mailFrom;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    @Autowired
    public PasswordResetService(UserRepository userRepository, PasswordResetTokenRepository tokenRepository,
                                PasswordEncoder passwordEncoder, LoginAttemptLimiter attemptLimiter,
                                ObjectProvider<JavaMailSender> mailSender,
                                @Value("${app.features.password-reset:false}") boolean enabled,
                                @Value("${app.password-reset.token-minutes:15}") long tokenMinutes,
                                @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl,
                                @Value("${app.mail.from:}") String mailFrom) {
        this(userRepository, tokenRepository, passwordEncoder, attemptLimiter, mailSender, enabled, tokenMinutes,
                frontendUrl, mailFrom, Clock.systemDefaultZone());
    }

    PasswordResetService(UserRepository userRepository, PasswordResetTokenRepository tokenRepository,
                         PasswordEncoder passwordEncoder, LoginAttemptLimiter attemptLimiter,
                         ObjectProvider<JavaMailSender> mailSender, boolean enabled, long tokenMinutes,
                         String frontendUrl, String mailFrom, Clock clock) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.attemptLimiter = attemptLimiter;
        this.mailSender = mailSender;
        this.enabled = enabled;
        this.tokenMinutes = tokenMinutes;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
        this.mailFrom = mailFrom;
        this.clock = clock;
    }

    public boolean isEnabled() {
        return enabled;
    }

    /** #45. Mỗi email tối đa 5 yêu cầu/15 phút (cùng giới hạn đăng nhập) để không bị lợi dụng gửi thư rác. */
    @Transactional
    public void requestReset(String rawEmail) {
        ensureEnabled();
        String email = AuthService.normalizeEmail(rawEmail);
        String key = RESET_KEY_PREFIX + email;
        attemptLimiter.checkAllowed(key);
        attemptLimiter.recordFailure(key);

        userRepository.findByEmail(email)
                .filter(u -> u.getStatus() != UserStatus.DELETED)
                .ifPresent(this::createAndSend);
    }

    /** #46. Không tự đăng nhập sau khi đặt lại: người dùng đăng nhập bằng mật khẩu mới. */
    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        ensureEnabled();
        LocalDateTime now = LocalDateTime.now(clock);
        PasswordResetToken token = tokenRepository.findByTokenHash(sha256(rawToken))
                .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(now))
                .orElseThrow(() -> BusinessException.invalidState(INVALID_LINK));
        User user = token.getUser();
        if (user.getStatus() == UserStatus.DELETED) {
            throw BusinessException.invalidState(INVALID_LINK);
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        token.setUsedAt(now);
        userRepository.save(user);
        tokenRepository.save(token);
        // Đổi mật khẩu thành công thì bỏ đếm đăng nhập sai, người dùng đăng nhập được ngay
        attemptLimiter.reset(AuthService.LOGIN_KEY_PREFIX + user.getEmail());
    }

    private void createAndSend(User user) {
        LocalDateTime now = LocalDateTime.now(clock);
        tokenRepository.invalidateUnused(user.getId(), now);

        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        tokenRepository.save(PasswordResetToken.builder()
                .user(user)
                .tokenHash(sha256(rawToken))
                .expiresAt(now.plusMinutes(tokenMinutes))
                .build());

        String link = frontendUrl + "/reset-password?token=" + rawToken;
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.error("Chưa cấu hình gửi mail (spring.mail.*): không gửi được thư đặt lại mật khẩu cho user {}", user.getId());
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        if (!mailFrom.isBlank()) {
            message.setFrom(mailFrom);
        }
        message.setTo(user.getEmail());
        message.setSubject("[Dropship Assistant] Đặt lại mật khẩu");
        message.setText("""
                Xin chào,

                Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu cho tài khoản Dropship Assistant gắn với email này.
                Mở liên kết dưới đây để đặt mật khẩu mới. Liên kết dùng được một lần và hết hạn sau %d phút:

                %s

                Nếu bạn không yêu cầu, hãy bỏ qua thư này; mật khẩu hiện tại vẫn giữ nguyên.
                """.formatted(tokenMinutes, link));
        try {
            sender.send(message);
        } catch (MailException ex) {
            // Không báo lỗi ra ngoài (giữ thông báo chung của #45); ghi log để người vận hành kiểm tra SMTP
            log.error("Gửi thư đặt lại mật khẩu thất bại cho user {}: {}", user.getId(), ex.getMessage());
        }
    }

    private void ensureEnabled() {
        if (!enabled) {
            throw BusinessException.notFound("Chức năng quên mật khẩu chưa được bật");
        }
    }

    static String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("JVM không hỗ trợ SHA-256", ex);
        }
    }
}
