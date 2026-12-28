package nl.sozpublishing.api.common.db;

import nl.sozpublishing.api.common.error.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Turns the public id of a row, the random uuid that is the only id the outside ever sees (§11),
 * into the bigint key the database links with. The bigint never leaves the server.
 *
 * <p>The table name is not part of the request: it comes from the fixed list below, the same way
 * {@link SortColumns} handles a sort column, so no request can reach another table. A uuid that
 * belongs to nothing gives a clean 404, never a 500 and never a hint that the row exists.
 */
@Component
public class PublicIds {

    /** Every table that has a public_id. Nothing outside this list can be asked for. */
    private static final Set<String> TABLES = Set.of(
            "users", "authors", "user_tokens",
            "books", "book_images", "book_preview_pages", "genres", "stored_files", "reviews",
            "projects", "project_events", "manuscripts", "documents", "notifications",
            "agreements", "costs", "sales", "royalty_payouts", "invoices", "invoice_lines",
            "posts", "pages", "contact_messages", "newsletter_subscribers", "campaigns",
            "mail_outbox",
            "stock_movements", "discount_codes", "shipping_rates", "withdrawals", "payments",
            "audit_log",
            "orders", "order_items");

    private final JdbcClient db;

    public PublicIds(JdbcClient db) {
        this.db = db;
    }

    /** The bigint key of the row, or 404 when nothing carries this uuid. */
    public long require(String table, UUID publicId) {
        return find(table, publicId).orElseThrow(ApiException::notFound);
    }

    /** The bigint key of the row, if there is one. */
    private Optional<Long> find(String table, UUID publicId) {
        if (publicId == null) {
            return Optional.empty();
        }
        return db.sql("SELECT id FROM " + checked(table) + " WHERE public_id = :publicId")
                .param("publicId", publicId)
                .query(Long.class)
                .optional();
    }

    /** The same for an optional reference in a form: null stays null, rubbish gives 404. */
    public Long optional(String table, UUID publicId) {
        return publicId == null ? null : require(table, publicId);
    }

    /** The uuid of every named row of one table, in one query, for a page of answers. */
    public Map<Long, UUID> publicIdsOf(String table, Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, UUID> found = new HashMap<>();
        db.sql("SELECT id, public_id FROM " + checked(table) + " WHERE id IN (:ids)")
                .param("ids", ids)
                .query((rs, rowNum) -> Map.entry(rs.getLong("id"),
                        rs.getObject("public_id", UUID.class)))
                .list()
                .forEach(entry -> found.put(entry.getKey(), entry.getValue()));
        return found;
    }

    /** The uuid of a row, for an answer that was built from the bigint key. */
    public UUID publicIdOf(String table, long id) {
        return db.sql("SELECT public_id FROM " + checked(table) + " WHERE id = :id")
                .param("id", id)
                .query(UUID.class)
                .optional()
                .orElse(null);
    }

    /** Every bigint key for these uuids, in the order the uuids came in; 404 if one is unknown. */
    public List<Long> requireAll(String table, List<UUID> publicIds) {
        if (publicIds == null || publicIds.isEmpty()) {
            return List.of();
        }
        return publicIds.stream().map(publicId -> require(table, publicId)).toList();
    }

    private static String checked(String table) {
        if (!TABLES.contains(table)) {
            throw new IllegalArgumentException("Not a table with a public id: " + table);
        }
        return table;
    }
}
