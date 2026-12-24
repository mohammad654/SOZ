package nl.sozpublishing.api.common.audit;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.db.SqlTime;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Who changed what and when, for admin, finance and security events. Never a password, a token or
 * more personal data than the entry needs.
 */
@Service
public class AuditService {

    private final JdbcClient db;
    private final Json json;

    public AuditService(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void record(Long actorUserId, String actorEmail, String action, String entityType,
                       Long entityId, Map<String, Object> detail) {
        db.sql("""
                        INSERT INTO audit_log (at, actor_user_id, actor_email, action, entity_type, entity_id, detail)
                        VALUES (:at, :actor, :email, :action, :entityType, :entityId, CAST(:detail AS jsonb))
                        """)
                .param("at", SqlTime.now())
                .param("actor", actorUserId)
                .param("email", actorEmail)
                .param("action", action)
                .param("entityType", entityType)
                .param("entityId", entityId)
                .param("detail", json.write(detail == null ? Map.of() : detail))
                .update();
    }

    /**
     * Takes the address of a removed account out of the trail. The trail itself stays: who did
     * what is still there as the user id, but a deleted account leaves no address behind.
     */
    @Transactional(propagation = Propagation.REQUIRED)
    public void renameActor(long userId, String placeholder) {
        db.sql("UPDATE audit_log SET actor_email = :placeholder WHERE actor_user_id = :userId")
                .param("placeholder", placeholder)
                .param("userId", userId)
                .update();
    }

    public List<AuditEntry> recent(String action, int limit, int offset) {
        return db.sql("""
                        SELECT id, at, actor_user_id, actor_email, action, entity_type, entity_id, detail::text AS detail
                        FROM audit_log
                        WHERE (CAST(:action AS text) IS NULL OR action = :action)
                        ORDER BY at DESC
                        LIMIT :limit OFFSET :offset
                        """)
                .param("action", action)
                .param("limit", limit)
                .param("offset", offset)
                .query((rs, rowNum) -> new AuditEntry(
                        rs.getLong("id"),
                        rs.getTimestamp("at").toInstant(),
                        rs.getObject("actor_user_id", Long.class),
                        rs.getString("actor_email"),
                        rs.getString("action"),
                        rs.getString("entity_type"),
                        rs.getObject("entity_id", Long.class),
                        json.readMap(rs.getString("detail"))))
                .list();
    }

    public long count(String action) {
        Long total = db.sql("SELECT count(*) FROM audit_log WHERE (CAST(:action AS text) IS NULL OR action = :action)")
                .param("action", action)
                .query(Long.class)
                .single();
        return total == null ? 0 : total;
    }
}
