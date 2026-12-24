package nl.sozpublishing.api.common.ratelimit;

import nl.sozpublishing.api.common.error.ApiException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * A fixed window per key, in memory and per process (D-17). One API instance is enough for this
 * site. The limits themselves live in {@link RateLimits}.
 */
@Component
public class RateLimiter {

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    /** Counts one attempt and refuses with 429 when the limit for this window is reached. */
    public void check(String bucket, String key, int limit, Duration window) {
        if (key == null || key.isBlank()) {
            return;
        }
        Instant now = Instant.now();
        Window current = windows.compute(bucket + '|' + key, (ignored, existing) ->
                existing == null || existing.expiresAt().isBefore(now)
                        ? new Window(now.plus(window), new AtomicInteger(0))
                        : existing);
        if (current.count().incrementAndGet() > limit) {
            throw ApiException.rateLimited(Math.max(1, Duration.between(now, current.expiresAt()).toSeconds()));
        }
    }

    /** Forgets the attempts for a key, used after a sign-in that worked. */
    public void clear(String bucket, String key) {
        if (key != null && !key.isBlank()) {
            windows.remove(bucket + '|' + key);
        }
    }

    @Scheduled(fixedDelay = 300_000L)
    void removeExpiredWindows() {
        Instant now = Instant.now();
        windows.entrySet().removeIf(entry -> entry.getValue().expiresAt().isBefore(now));
    }

    private record Window(Instant expiresAt, AtomicInteger count) {
    }
}
