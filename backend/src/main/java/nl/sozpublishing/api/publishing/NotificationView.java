package nl.sozpublishing.api.publishing;

import java.time.Instant;
import java.util.Map;

/**
 * One line in the portal. The text is a key with parameters, so the same notification reads in the
 * language the portal is open in, and nothing is stored in only one language.
 */
public record NotificationView(
        long id,
        String type,
        String messageKey,
        Map<String, Object> params,
        Long projectId,
        String link,
        boolean read,
        Instant createdAt) {
}
