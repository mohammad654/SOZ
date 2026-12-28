package nl.sozpublishing.api.publishing;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * One line in the portal. The text is a key with parameters, so the same notification reads in the
 * language the portal is open in, and nothing is stored in only one language.
 */
public record NotificationView(
        UUID id,
        String type,
        String messageKey,
        Map<String, Object> params,
        UUID projectId,
        String link,
        boolean read,
        Instant createdAt) {
}
