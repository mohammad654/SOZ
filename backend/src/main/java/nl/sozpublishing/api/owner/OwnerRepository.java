package nl.sozpublishing.api.owner;

import nl.sozpublishing.api.admin.AdminDtos;
import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.db.SortColumns;
import nl.sozpublishing.api.common.page.PageQuery;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Accounts, roles and the audit log. Only the owner reads these (§11). */
@Repository
public class OwnerRepository {

    private static final SortColumns AUDIT_SORT = new SortColumns(Map.of(
            "at", "l.at", "action", "l.action"), "l.at");

    private final JdbcClient db;
    private final Json json;

    public OwnerRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public List<AdminDtos.UserRow> users(String search, String role) {
        return db.sql("""
                        SELECT u.public_id, u.email, u.role, u.enabled, u.email_verified_at, u.first_name,
                               u.last_name, u.locale, u.last_sign_in_at, u.created_at,
                               a.public_id AS author_id
                        FROM users u
                        LEFT JOIN authors a ON a.user_id = u.id
                        WHERE u.anonymised_at IS NULL
                          AND (CAST(:role AS text) IS NULL OR u.role = :role)
                          AND (CAST(:search AS text) IS NULL
                               OR lower(u.email) LIKE :searchLike
                               OR lower(concat_ws(' ', u.first_name, u.last_name))
                                  LIKE :searchLike)
                        ORDER BY u.created_at DESC
                        LIMIT 500
                        """)
                .param("role", role)
                .param("search", search)
                .param("searchLike", searchPattern(search))
                .query((ResultSet rs, int rowNum) -> new AdminDtos.UserRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("email"),
                        rs.getString("role"),
                        rs.getBoolean("enabled"),
                        rs.getTimestamp("email_verified_at") != null,
                        rs.getString("first_name"),
                        rs.getString("last_name"),
                        rs.getString("locale"),
                        rs.getObject("author_id", UUID.class),
                        instant(rs, "last_sign_in_at"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public long countAudit(String action, String entityType) {
        return db.sql("""
                        SELECT count(*) FROM audit_log
                        WHERE (CAST(:action AS text) IS NULL OR action = :action)
                          AND (CAST(:entity AS text) IS NULL OR entity_type = :entity)
                        """)
                .param("action", action)
                .param("entity", entityType)
                .query(Long.class)
                .single();
    }

    /** One row of the log with the record it names still as the number the database holds. */
    public record AuditEntry(AdminDtos.AuditRow row, Long entityId) {
    }

    public List<AuditEntry> audit(String action, String entityType, PageQuery paging) {
        return db.sql("""
                        SELECT l.public_id, l.at, u.public_id AS actor_public_id, l.actor_email,
                               l.action, l.entity_type, l.entity_id, l.detail
                        FROM audit_log l
                        LEFT JOIN users u ON u.id = l.actor_user_id
                        WHERE (CAST(:action AS text) IS NULL OR l.action = :action)
                          AND (CAST(:entity AS text) IS NULL OR l.entity_type = :entity)
                        ORDER BY %s
                        LIMIT :size OFFSET :offset
                        """.formatted(AUDIT_SORT.orderBy(paging.sort())))
                .param("action", action)
                .param("entity", entityType)
                .param("size", paging.size())
                .param("offset", paging.offset())
                .query((ResultSet rs, int rowNum) -> new AuditEntry(
                        new AdminDtos.AuditRow(
                                rs.getObject("public_id", UUID.class),
                                rs.getTimestamp("at").toInstant(),
                                rs.getObject("actor_public_id", UUID.class),
                                rs.getString("actor_email"),
                                rs.getString("action"),
                                rs.getString("entity_type"),
                                null,
                                json.readMap(rs.getString("detail"))),
                        rs.getObject("entity_id", Long.class)))
                .list();
    }

    /** The names used so far, so the log can be filtered without typing a name by hand. */
    public List<String> auditActions() {
        return db.sql("SELECT DISTINCT action FROM audit_log ORDER BY action")
                .query(String.class)
                .list();
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        java.sql.Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    /** The wildcards live in the parameter, never in the SQL text (§11: named parameters only). */
    private static String searchPattern(String search) {
        return search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%";
    }

}
