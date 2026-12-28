package nl.sozpublishing.api.common.mail;

import java.time.Instant;
import java.util.UUID;

/** One row of the outbox. Mail is never sent inside a request or inside a transaction. */
public record MailMessage(
        long id,
        UUID publicId,
        String toAddress,
        String subject,
        String bodyText,
        String bodyHtml,
        String language,
        String template,
        int attempts,
        Instant createdAt,
        Instant sentAt,
        String lastError) {
}
