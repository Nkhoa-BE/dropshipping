package com.dropshipassistant.backend.security;

import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;

/**
 * Giới hạn số lần thử (Contract V2.4 dòng 18): quá maxFailures lần trong cửa sổ windowMinutes phút
 * thì trả 429 TOO_MANY_ATTEMPTS cho đến khi lần thử cũ nhất trôi ra khỏi cửa sổ.
 * Khóa theo chuỗi key (vd "login:email", "reset:email", "delete:userId"), không theo IP: chặn dò mật khẩu
 * một tài khoản cụ thể. Lưu trong bộ nhớ: khởi động lại Backend thì xóa hết, đủ cho phạm vi đồ án
 * (triển khai nhiều máy chủ cần chuyển sang Redis hoặc bảng CSDL).
 */
@Component
public class LoginAttemptLimiter {

    private final int maxFailures;
    private final Duration window;
    private final Clock clock;
    private final Map<String, Deque<Instant>> failures = new HashMap<>();

    @Autowired
    public LoginAttemptLimiter(@Value("${app.security.login.max-failures:5}") int maxFailures,
                               @Value("${app.security.login.window-minutes:15}") long windowMinutes) {
        this(maxFailures, Duration.ofMinutes(windowMinutes), Clock.systemUTC());
    }

    LoginAttemptLimiter(int maxFailures, Duration window, Clock clock) {
        this.maxFailures = maxFailures;
        this.window = window;
        this.clock = clock;
    }

    /** Ném 429 nếu key đã đủ maxFailures lần trong cửa sổ; gọi TRƯỚC khi kiểm tra mật khẩu. */
    public synchronized void checkAllowed(String key) {
        Deque<Instant> list = prune(key);
        if (list != null && list.size() >= maxFailures) {
            Duration wait = Duration.between(clock.instant(), list.peekFirst().plus(window));
            long minutes = Math.max(1, (wait.toSeconds() + 59) / 60);
            throw new BusinessException(ErrorCode.TOO_MANY_ATTEMPTS,
                    "Bạn đã thử quá " + maxFailures + " lần. Vui lòng thử lại sau " + minutes + " phút");
        }
    }

    public synchronized void recordFailure(String key) {
        failures.computeIfAbsent(key, k -> new ArrayDeque<>()).addLast(clock.instant());
        prune(key);
    }

    /** Đăng nhập đúng thì xóa lịch sử sai của key. */
    public synchronized void reset(String key) {
        failures.remove(key);
    }

    private Deque<Instant> prune(String key) {
        Deque<Instant> list = failures.get(key);
        if (list == null) {
            return null;
        }
        Instant threshold = clock.instant().minus(window);
        while (!list.isEmpty() && !list.peekFirst().isAfter(threshold)) {
            list.pollFirst();
        }
        if (list.isEmpty()) {
            failures.remove(key);
            return null;
        }
        return list;
    }
}
