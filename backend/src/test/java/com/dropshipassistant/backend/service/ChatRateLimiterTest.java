package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Giới hạn câu hỏi chatbot (Contract V2.15, A.3 "Chatbot"): cửa sổ trượt 60 giây, mỗi người dùng một bộ đếm. */
class ChatRateLimiterTest {

    /** Đồng hồ chỉnh tay để không phải chờ thật. */
    static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-16T09:30:00Z");

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final MutableClock clock = new MutableClock();

    @Test
    void sixthWithin60Seconds_429_messageUsesConfiguredLimitAndSecondsRoundedUp() {
        ChatRateLimiter limiter = new ChatRateLimiter(5, clock);
        for (int i = 0; i < 5; i++) {
            limiter.acquire(7L);
            clock.advance(Duration.ofMillis(10_100));   // câu thứ 5 ở giây 40,4
        }
        // Giây 50,5: câu đầu (giây 0) còn 9,5 giây nữa mới ra khỏi cửa sổ → làm tròn lên 10
        assertThatThrownBy(() -> limiter.acquire(7L))
                .isInstanceOfSatisfying(BusinessException.class, ex -> {
                    assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.TOO_MANY_ATTEMPTS);
                    assertThat(ex.getMessage()).isEqualTo(
                            "Bạn chỉ được gửi tối đa 5 câu hỏi mỗi phút. Vui lòng thử lại sau 10 giây");
                });
    }

    @Test
    void limitComesFromConfig_notHardCoded() {
        ChatRateLimiter limiter = new ChatRateLimiter(2, clock);
        limiter.acquire(7L);
        limiter.acquire(7L);
        assertThatThrownBy(() -> limiter.acquire(7L)).hasMessageContaining("tối đa 2 câu hỏi");
    }

    @Test
    void slidingWindow_oldestLeavesAfter60Seconds() {
        ChatRateLimiter limiter = new ChatRateLimiter(5, clock);
        for (int i = 0; i < 5; i++) {
            limiter.acquire(7L);
        }
        clock.advance(Duration.ofSeconds(59));
        assertThatThrownBy(() -> limiter.acquire(7L)).isInstanceOf(BusinessException.class);
        clock.advance(Duration.ofSeconds(1));   // đúng 60 giây: 5 câu cũ ra khỏi cửa sổ
        assertThatCode(() -> limiter.acquire(7L)).doesNotThrowAnyException();
    }

    @Test
    void rejectedAttemptIsNotCounted() {
        ChatRateLimiter limiter = new ChatRateLimiter(5, clock);
        for (int i = 0; i < 5; i++) {
            limiter.acquire(7L);
        }
        clock.advance(Duration.ofSeconds(30));
        assertThatThrownBy(() -> limiter.acquire(7L)).isInstanceOf(BusinessException.class);
        clock.advance(Duration.ofSeconds(30));
        // Nếu lần bị từ chối ở giây 30 được đếm thì giây 60 vẫn còn 1 câu trong cửa sổ; 5 câu mới phải đều qua
        for (int i = 0; i < 5; i++) {
            assertThatCode(() -> limiter.acquire(7L)).doesNotThrowAnyException();
        }
    }

    @Test
    void countsPerUser() {
        ChatRateLimiter limiter = new ChatRateLimiter(5, clock);
        for (int i = 0; i < 5; i++) {
            limiter.acquire(7L);
        }
        assertThatCode(() -> limiter.acquire(8L)).doesNotThrowAnyException();
    }

    @Test
    void waitIsAtLeastOneSecond() {
        ChatRateLimiter limiter = new ChatRateLimiter(1, clock);
        limiter.acquire(7L);
        clock.advance(Duration.ofMillis(59_999));
        assertThatThrownBy(() -> limiter.acquire(7L)).hasMessageEndingWith("sau 1 giây");
    }
}
