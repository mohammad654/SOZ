package nl.sozpublishing.api.common.privacy;

import nl.sozpublishing.api.auth.TokenService;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.storage.FileStorage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;

/**
 * The nightly clean-up (§13): expired links, orders that were never paid, and manuscripts that
 * were declined longer ago than the period in the privacy statement. Demo data and paid orders are
 * never touched, and each record is removed on its own so one problem does not stop the rest.
 */
@Component
public class RetentionJob {

    private static final Logger log = LoggerFactory.getLogger(RetentionJob.class);
    private static final int BATCH = 200;

    private final RetentionRepository retention;
    private final TokenService tokens;
    private final FileStorage files;
    private final SozProperties properties;

    public RetentionJob(RetentionRepository retention, TokenService tokens, FileStorage files,
                        SozProperties properties) {
        this.retention = retention;
        this.tokens = tokens;
        this.files = files;
        this.properties = properties;
    }

    @Scheduled(cron = "0 15 3 * * *", zone = "Europe/Amsterdam")
    public void removeWhatMayGo() {
        removeExpiredLinks();
        removeUnpaidOrders();
        removeDeclinedManuscripts();
        removeOldSentMail();
        removeHandledMessages();
        removeOldAuditEntries();
    }

    private void removeHandledMessages() {
        int removed = retention.removeHandledMessagesBefore(
                properties.retention().handledMessageDays(), BATCH);
        if (removed > 0) {
            log.info("Removed {} messages that were answered long ago", removed);
        }
    }

    private void removeOldAuditEntries() {
        int removed = retention.removeAuditBefore(properties.retention().auditDays(), BATCH);
        if (removed > 0) {
            log.info("Removed {} log entries that may go", removed);
        }
    }

    private void removeOldSentMail() {
        int removed = retention.removeSentMailBefore(properties.retention().sentMailDays(), BATCH);
        if (removed > 0) {
            log.info("Removed {} mails that were sent long ago", removed);
        }
    }

    private void removeExpiredLinks() {
        int removed = tokens.removeExpired(Duration.ofDays(properties.retention().tokenDays()));
        if (removed > 0) {
            log.info("Removed {} expired links", removed);
        }
    }

    private void removeUnpaidOrders() {
        List<Long> orders = retention.unpaidOrdersBefore(properties.retention().unpaidOrderDays(), BATCH);
        int removed = 0;
        for (Long id : orders) {
            try {
                removed += retention.removeOrder(id);
            } catch (RuntimeException e) {
                log.warn("Could not remove order {}: {}", id, e.getMessage());
            }
        }
        if (removed > 0) {
            log.info("Removed {} orders that were never paid", removed);
        }
    }

    private void removeDeclinedManuscripts() {
        List<RetentionRepository.Manuscript> manuscripts =
                retention.declinedManuscriptsBefore(properties.retention().declinedManuscriptDays(), BATCH);
        int removed = 0;
        for (RetentionRepository.Manuscript manuscript : manuscripts) {
            try {
                removed += retention.removeManuscript(manuscript.id());
                if (manuscript.fileId() != null) {
                    files.delete(manuscript.fileId());
                }
            } catch (RuntimeException e) {
                log.warn("Could not remove manuscript {}: {}", manuscript.id(), e.getMessage());
            }
        }
        if (removed > 0) {
            log.info("Removed {} declined manuscripts", removed);
        }
    }
}
