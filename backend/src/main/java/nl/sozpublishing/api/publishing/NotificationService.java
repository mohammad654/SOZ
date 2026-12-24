package nl.sozpublishing.api.publishing;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.sql.ResultSet;
import java.util.List;
import java.util.Map;

/**
 * Notifications in a portal. Reading and marking are always bound to the signed-in user, so one
 * account can never see or touch the line of another (§11).
 */
@Service
public class NotificationService {

    public static final String PROJECT_PHASE = "PROJECT_PHASE";
    public static final String PROJECT_APPROVAL = "PROJECT_APPROVAL";
    public static final String DOCUMENT = "DOCUMENT";
    public static final String ROYALTY = "ROYALTY";
    public static final String ORDER = "ORDER";
    public static final String GENERAL = "GENERAL";

    private final JdbcClient db;
    private final Json json;

    public NotificationService(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public long notify(long userId, String type, String messageKey, Map<String, Object> params,
                       Long projectId, String link) {
        return db.sql("""
                        INSERT INTO notifications (user_id, type, message_key, params, project_id, link)
                        VALUES (:user, :type, :key, CAST(:params AS jsonb), :project, :link)
                        RETURNING id
                        """)
                .param("user", userId)
                .param("type", type)
                .param("key", messageKey)
                .param("params", json.write(params == null ? Map.of() : params))
                .param("project", projectId)
                .param("link", link)
                .query(Long.class)
                .single();
    }

    public PagedResult<NotificationView> list(long userId, PageQuery query) {
        long total = db.sql("SELECT count(*) FROM notifications WHERE user_id = :me")
                .param("me", userId)
                .query(Long.class)
                .single();
        if (total == 0) {
            return PagedResult.empty(query);
        }
        List<NotificationView> rows = db.sql("""
                        SELECT id, type, message_key, params, project_id, link, read_at, created_at
                        FROM notifications
                        WHERE user_id = :me
                        ORDER BY created_at DESC
                        LIMIT :size OFFSET :offset
                        """)
                .param("me", userId)
                .param("size", query.size())
                .param("offset", query.offset())
                .query((ResultSet rs, int rowNum) -> new NotificationView(
                        rs.getLong("id"),
                        rs.getString("type"),
                        rs.getString("message_key"),
                        json.readMap(rs.getString("params")),
                        rs.getObject("project_id", Long.class),
                        rs.getString("link"),
                        rs.getTimestamp("read_at") != null,
                        rs.getTimestamp("created_at").toInstant()))
                .list();
        return PagedResult.of(rows, query, total);
    }

    public int unreadCount(long userId) {
        return db.sql("SELECT count(*) FROM notifications WHERE user_id = :me AND read_at IS NULL")
                .param("me", userId)
                .query(Integer.class)
                .single();
    }

    /** Someone else's notice is simply not there, and reading it twice is no mistake. */
    public void markRead(long userId, long id) {
        Boolean mine = db.sql("SELECT EXISTS (SELECT 1 FROM notifications WHERE id = :id AND user_id = :me)")
                .param("id", id)
                .param("me", userId)
                .query(Boolean.class)
                .single();
        if (!Boolean.TRUE.equals(mine)) {
            throw ApiException.notFound();
        }
        db.sql("UPDATE notifications SET read_at = now() WHERE id = :id AND user_id = :me AND read_at IS NULL")
                .param("id", id)
                .param("me", userId)
                .update();
    }

    public void markAllRead(long userId) {
        db.sql("UPDATE notifications SET read_at = now() WHERE user_id = :me AND read_at IS NULL")
                .param("me", userId)
                .update();
    }
}
