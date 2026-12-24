package nl.sozpublishing.api.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** Expired links are removed every night; they are of no use to anyone afterwards (Phase 13). */
@Component
public class TokenCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(TokenCleanupJob.class);

    private final TokenService tokens;

    public TokenCleanupJob(TokenService tokens) {
        this.tokens = tokens;
    }

    @Scheduled(cron = "0 15 3 * * *", zone = "Europe/Amsterdam")
    public void removeExpiredTokens() {
        int removed = tokens.removeExpired(Duration.ofDays(7));
        if (removed > 0) {
            log.info("Removed {} expired links", removed);
        }
    }
}
