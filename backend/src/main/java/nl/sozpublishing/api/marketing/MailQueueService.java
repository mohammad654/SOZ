package nl.sozpublishing.api.marketing;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.mail.MailMessage;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SozPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What the admin sees of the outbox: how much is waiting, what keeps failing and why, and a button
 * to try a stuck mail again (R8.1). The mail itself is never shown to anyone but the admin.
 */
@Service
public class MailQueueService {

    private static final int FAILED_LIMIT = 100;

    private final MailOutbox outbox;
    private final SozProperties properties;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final PublicIds publicIds;

    public MailQueueService(MailOutbox outbox, SozProperties properties, AuditService audit,
                            CurrentUser currentUser, PublicIds publicIds) {
        this.outbox = outbox;
        this.properties = properties;
        this.audit = audit;
        this.currentUser = currentUser;
        this.publicIds = publicIds;
    }

    public MarketingDtos.MailQueue queue() {
        int maxAttempts = properties.mail().maxAttempts();
        MailOutbox.Counts counts = outbox.counts(maxAttempts);
        List<MarketingDtos.MailRow> failed = outbox.failed(FAILED_LIMIT, maxAttempts).stream()
                .map(this::row)
                .toList();
        return new MarketingDtos.MailQueue(counts.waiting(), counts.stuck(), counts.sent(), failed);
    }

    @Transactional
    public MarketingDtos.MailQueue retry(UUID publicId) {
        long id = publicIds.require("mail_outbox", publicId);
        outbox.retry(id);
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), AuditActions.MAIL_RETRIED, "mail", id, Map.of());
        return queue();
    }

    private MarketingDtos.MailRow row(MailMessage message) {
        return new MarketingDtos.MailRow(message.publicId(), message.toAddress(), message.subject(),
                message.template(), message.language(), message.attempts(), message.lastError(),
                message.createdAt());
    }
}
