package com.dropshipassistant.backend.security;

import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** V2.4 dòng 18: 5 lần sai trong 15 phút → 429; hết cửa sổ thì thử lại được; reset xóa đếm. */
class LoginAttemptLimiterTest {

    /** Đồng hồ chỉnh tay được để không phải chờ thật. */
    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-11-10T08:00:00Z");

        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    private final MutableClock clock = new MutableClock();
    private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(5, Duration.ofMinutes(15), clock);

    @Test
    void fifthFailure_blocksNextAttempt_with429AndMinutes() {
        for (int i = 0; i < 4; i++) {
            limiter.recordFailure("login:a@b.vn");
        }
        assertThatCode(() -> limiter.checkAllowed("login:a@b.vn")).doesNotThrowAnyException();

        limiter.recordFailure("login:a@b.vn");
        assertThatThrownBy(() -> limiter.checkAllowed("login:a@b.vn"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("15 phút")
                .extracting("errorCode").isEqualTo(ErrorCode.TOO_MANY_ATTEMPTS);
    }

    @Test
    void afterWindow_oldFailuresExpire() {
        for (int i = 0; i < 5; i++) {
            limiter.recordFailure("k");
        }
        clock.now = clock.now.plus(Duration.ofMinutes(15)).plusSeconds(1);

        assertThatCode(() -> limiter.checkAllowed("k")).doesNotThrowAnyException();
    }

    @Test
    void reset_clearsCount_andKeysAreIndependent() {
        for (int i = 0; i < 5; i++) {
            limiter.recordFailure("login:a@b.vn");
        }
        assertThatCode(() -> limiter.checkAllowed("login:other@b.vn")).doesNotThrowAnyException();

        limiter.reset("login:a@b.vn");
        assertThatCode(() -> limiter.checkAllowed("login:a@b.vn")).doesNotThrowAnyException();
    }
}
