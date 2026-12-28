package nl.sozpublishing.api.common.audit;

import java.util.Map;

/**
 * Which table an audit row's entity lives in. The log keeps the bigint key of the record, because
 * that is what the code had at the moment of the action; the owner's screen is given the random id
 * instead, so no number ever leaves the server (§11). A name that is not here has no record to
 * point at, such as an export.
 */
public final class AuditEntities {

    private static final Map<String, String> TABLES = Map.ofEntries(
            Map.entry("agreement", "agreements"),
            Map.entry("author", "authors"),
            Map.entry("book", "books"),
            Map.entry("campaign", "campaigns"),
            Map.entry("cost", "costs"),
            Map.entry("discount", "discount_codes"),
            Map.entry("document", "documents"),
            Map.entry("genre", "genres"),
            Map.entry("invoice", "invoices"),
            Map.entry("mail", "mail_outbox"),
            Map.entry("manuscript", "manuscripts"),
            Map.entry("message", "contact_messages"),
            Map.entry("order", "orders"),
            Map.entry("payment", "payments"),
            Map.entry("post", "posts"),
            Map.entry("project", "projects"),
            Map.entry("review", "reviews"),
            Map.entry("user", "users"),
            Map.entry("withdrawal", "withdrawals"));

    private AuditEntities() {
    }

    /** The table of an entity name, or null when the name points at no record. */
    public static String tableOf(String entityType) {
        return entityType == null ? null : TABLES.get(entityType);
    }
}
