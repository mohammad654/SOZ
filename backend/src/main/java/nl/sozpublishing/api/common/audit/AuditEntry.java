package nl.sozpublishing.api.common.audit;

import java.time.Instant;
import java.util.Map;

/** One line of the audit log, as the owner sees it. */
public record AuditEntry(
        long id,
        Instant at,
        Long actorUserId,
        String actorEmail,
        String action,
        String entityType,
        Long entityId,
        Map<String, Object> detail) {
}
