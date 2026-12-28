package nl.sozpublishing.api.content;

import nl.sozpublishing.api.common.db.Json;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * News and events. Upcoming events come first and past ones below, which is why the list is
 * sorted on a computed key rather than on one column.
 */
@Repository
public class PostRepository {

    private static final String COLUMNS = """
            p.id, p.public_id, p.slug, p.type, p.title::text AS title, p.intro::text AS intro, p.body::text AS body,
            p.event_at, p.event_end_at, p.place, p.book_id, p.author_id,
            (SELECT public_id FROM stored_files WHERE id = p.image_file_id) AS image_file_id,
            p.status, p.published_at
            """;

    private final JdbcClient db;
    private final Json json;

    public PostRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public Optional<PostRow> findBySlug(String slug, boolean publishedOnly) {
        return db.sql("SELECT " + COLUMNS + " FROM posts p WHERE p.slug = :slug"
                        + (publishedOnly ? " AND p.status = 'PUBLISHED'" : ""))
                .param("slug", slug)
                .query(this::map)
                .optional();
    }

    public Optional<PostRow> findById(long id) {
        return db.sql("SELECT " + COLUMNS + " FROM posts p WHERE p.id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    /**
     * The news and events page: everything still to come first, in the order it happens, then
     * everything that has been, newest first.
     */
    public List<PostRow> findPublished(String type, boolean eventsOnly, int limit, int offset) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM posts p
                         WHERE p.status = 'PUBLISHED'
                           AND (CAST(:type AS text) IS NULL OR p.type = :type)
                           AND (:eventsOnly = false OR p.event_at IS NOT NULL)
                         ORDER BY
                           CASE WHEN coalesce(p.event_end_at, p.event_at) > now() THEN 0 ELSE 1 END,
                           CASE WHEN coalesce(p.event_end_at, p.event_at) > now() THEN p.event_at END ASC,
                           coalesce(p.event_at, p.published_at) DESC
                         LIMIT :limit OFFSET :offset
                        """)
                .param("type", type)
                .param("eventsOnly", eventsOnly)
                .param("limit", limit)
                .param("offset", offset)
                .query(this::map)
                .list();
    }

    public long countPublished(String type, boolean eventsOnly) {
        Long count = db.sql("""
                        SELECT count(*) FROM posts p
                        WHERE p.status = 'PUBLISHED'
                          AND (CAST(:type AS text) IS NULL OR p.type = :type)
                          AND (:eventsOnly = false OR p.event_at IS NOT NULL)
                        """)
                .param("type", type)
                .param("eventsOnly", eventsOnly)
                .query(Long.class)
                .single();
        return count == null ? 0 : count;
    }

    public List<PostRow> upcomingEvents(int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM posts p
                         WHERE p.status = 'PUBLISHED'
                           AND coalesce(p.event_end_at, p.event_at) > now()
                         ORDER BY p.event_at
                         LIMIT :limit
                        """)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    public List<PostRow> latestNews(int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM posts p
                         WHERE p.status = 'PUBLISHED'
                         ORDER BY coalesce(p.published_at, p.created_at) DESC
                         LIMIT :limit
                        """)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    public List<PostRow> byAuthor(long authorId, boolean events) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM posts p
                         WHERE p.status = 'PUBLISHED' AND p.author_id = :authorId
                        """ + (events
                        ? " AND coalesce(p.event_end_at, p.event_at) > now() ORDER BY p.event_at"
                        : " AND p.event_at IS NULL ORDER BY p.published_at DESC"))
                .param("authorId", authorId)
                .query(this::map)
                .list();
    }

    public List<PostRow> findAll(String type, String status, int limit, int offset) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM posts p
                         WHERE (CAST(:type AS text) IS NULL OR p.type = :type)
                           AND (CAST(:status AS text) IS NULL OR p.status = :status)
                         ORDER BY coalesce(p.event_at, p.published_at, p.created_at) DESC
                         LIMIT :limit OFFSET :offset
                        """)
                .param("type", type)
                .param("status", status)
                .param("limit", limit)
                .param("offset", offset)
                .query(this::map)
                .list();
    }

    public long countAll(String type, String status) {
        Long count = db.sql("""
                        SELECT count(*) FROM posts p
                        WHERE (CAST(:type AS text) IS NULL OR p.type = :type) AND (CAST(:status AS text) IS NULL OR p.status = :status)
                        """)
                .param("type", type)
                .param("status", status)
                .query(Long.class)
                .single();
        return count == null ? 0 : count;
    }

    /** Every published slug with its date, for the sitemap (Phase 14). */
    public List<SlugAndDate> publishedSlugs() {
        return db.sql("""
                        SELECT slug, coalesce(updated_at, published_at, created_at) AS changed_at
                        FROM posts WHERE status = 'PUBLISHED'
                        """)
                .query((rs, rowNum) -> new SlugAndDate(rs.getString("slug"),
                        rs.getTimestamp("changed_at").toInstant()))
                .list();
    }

    public record SlugAndDate(String slug, Instant changedAt) {
    }

    private PostRow map(ResultSet rs, int rowNum) throws SQLException {
        return new PostRow(
                rs.getLong("id"),
                rs.getObject("public_id", UUID.class),
                rs.getString("slug"),
                rs.getString("type"),
                json.readText(rs.getString("title")),
                json.readText(rs.getString("intro")),
                json.readText(rs.getString("body")),
                instant(rs, "event_at"),
                instant(rs, "event_end_at"),
                rs.getString("place"),
                rs.getObject("book_id", Long.class),
                rs.getObject("author_id", Long.class),
                rs.getObject("image_file_id", UUID.class),
                rs.getString("status"),
                instant(rs, "published_at"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        return rs.getTimestamp(column) == null ? null : rs.getTimestamp(column).toInstant();
    }
}
