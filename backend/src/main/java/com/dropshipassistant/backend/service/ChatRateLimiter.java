package com.dropshipassistant.backend.service;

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
 * Giới hạn câu hỏi chatbot (Contract V2.15, A.3 "Chatbot"): tối đa maxPerMinute câu trong 60 giây gần nhất cho mỗi
 * người dùng (cửa sổ trượt), cùng cách LoginAttemptLimiter. Vượt → 429 TOO_MANY_ATTEMPTS, message nêu số giây phải chờ
 * (làm tròn lên). Lần bị từ chối không được đếm.
 * <p>
 * Kiểm và ghi trong cùng một khối synchronized ({@link #acquire}): hai câu gửi cùng lúc không lọt qua giới hạn.
 * ChatService gọi sau bước kiểm tra dữ liệu (lỗi 400 không đếm) và trước khi kiểm sản phẩm, nên lượt bị 404 hoặc
 * AI Service lỗi vẫn được đếm. Lưu trong bộ nhớ: khởi động lại Backend thì mất đếm.
 */
@Component
public class ChatRateLimiter {

    static final Duration WINDOW = Duration.ofSeconds(60);

    private final int maxPerMinute;
    private final Clock clock;
    private final Map<Long, Deque<Instant>> requests = new HashMap<>();

    @Autowired
    public ChatRateLimiter(@Value("${app.chat.max-per-minute:5}") int maxPerMinute) {
        this(maxPerMinute, Clock.systemUTC());
    }

    ChatRateLimiter(int maxPerMinute, Clock clock) {
        this.maxPerMinute = maxPerMinute;
        this.clock = clock;
    }

    /** Ném 429 nếu người dùng đã gửi đủ maxPerMinute câu trong 60 giây gần nhất; ngược lại ghi nhận câu này. */
    public synchronized void acquire(Long userId) {
        Instant now = clock.instant();
        Deque<Instant> list = requests.computeIfAbsent(userId, k -> new ArrayDeque<>());
        Instant threshold = now.minus(WINDOW);
        while (!list.isEmpty() && !list.peekFirst().isAfter(threshold)) {
            list.pollFirst();
        }
        if (list.size() >= maxPerMinute) {
            long waitMillis = Duration.between(now, list.peekFirst().plus(WINDOW)).toMillis();
            long seconds = Math.max(1, (waitMillis + 999) / 1000);
            throw new BusinessException(ErrorCode.TOO_MANY_ATTEMPTS, "Bạn chỉ được gửi tối đa " + maxPerMinute
                    + " câu hỏi mỗi phút. Vui lòng thử lại sau " + seconds + " giây");
        }
        list.addLast(now);
    }
}
