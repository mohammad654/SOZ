package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** News, events, written pages, messages, reviews and the newsletter list. */
@Repository
public class AdminContentRepository {

    private final JdbcClient db;
    private final Json json;

    public AdminContentRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- posts

    public List<AdminDtos.PostRow> posts(String type, String status, String language,
                                         List<String> languages) {
        return db.sql("""
                        SELECT public_id, slug, title, type, status, event_at, published_at
                        FROM posts
                        WHERE (CAST(:type AS text) IS NULL OR type = :type)
                          AND (CAST(:status AS text) IS NULL OR status = :status)
                        ORDER BY COALESCE(event_at, published_at, created_at) DESC
                        LIMIT 500
                        """)
                .param("type", type)
                .param("status", status)
                .query((ResultSet rs, int rowNum) -> {
                    LocalizedText title = json.readText(rs.getString("title"));
                    return new AdminDtos.PostRow(
                            rs.getObject("public_id", UUID.class),
                            rs.getString("slug"),
                            title.in(language),
                            rs.getString("type"),
                            rs.getString("status"),
                            instant(rs, "event_at"),
                            instant(rs, "published_at"),
                            title.missing(languages));
                })
                .list();
    }

    public Optional<AdminDtos.PostDetail> post(long id, List<String> languages) {
        return db.sql("""
                        SELECT p.public_id, p.slug, p.type, p.title, p.intro, p.body, p.event_at,
                               p.event_end_at, p.place, p.status, p.published_at,
                               b.public_id AS book_public_id, a.public_id AS author_public_id,
                               (SELECT public_id FROM stored_files WHERE id = p.image_file_id)
                                   AS image_file_id
                        FROM posts p
                        LEFT JOIN books b ON b.id = p.book_id
                        LEFT JOIN authors a ON a.id = p.author_id
                        WHERE p.id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.PostDetail(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        rs.getString("type"),
                        text(rs, "title", languages),
                        text(rs, "intro", languages),
                        text(rs, "body", languages),
                        instant(rs, "event_at"),
                        instant(rs, "event_end_at"),
                        rs.getString("place"),
                        rs.getObject("book_public_id", UUID.class),
                        rs.getObject("author_public_id", UUID.class),
                        rs.getObject("image_file_id", UUID.class),
                        rs.getString("status"),
                        instant(rs, "published_at")))
                .optional();
    }

    public long insertPost(AdminRequests.PostForm form, LocalizedText[] parts, PostRefs refs) {
        return db.sql("""
                        INSERT INTO posts (slug, type, title, intro, body, event_at, event_end_at,
                                           place, book_id, author_id, image_file_id, status, published_at)
                        VALUES (:slug, :type, CAST(:title AS jsonb), CAST(:intro AS jsonb),
                                CAST(:body AS jsonb), :eventAt, :eventEndAt, :place, :book, :author,
                                :image, :status,
                                CASE WHEN :status = 'PUBLISHED' THEN now() ELSE NULL END)
                        RETURNING id
                        """)
                .params(postParams(form, parts, refs))
                .query(Long.class)
                .single();
    }

    /** What a post form points at, turned from its uuid into the key inside the database. */
    public record PostRefs(Long bookId, Long authorId, Long imageFileId) {
    }

    public void updatePost(long id, AdminRequests.PostForm form, LocalizedText[] parts, PostRefs refs) {
        Map<String, Object> params = postParams(form, parts, refs);
        params.put("id", id);
        int changed = db.sql("""
                        UPDATE posts SET slug = :slug, type = :type, title = CAST(:title AS jsonb),
                               intro = CAST(:intro AS jsonb), body = CAST(:body AS jsonb),
                               event_at = :eventAt, event_end_at = :eventEndAt, place = :place,
                               book_id = :book, author_id = :author, image_file_id = :image,
                               status = :status,
                               published_at = CASE WHEN :status = 'PUBLISHED'
                                                   THEN COALESCE(published_at, now()) ELSE NULL END,
                               updated_at = now()
                        WHERE id = :id
                        """)
                .params(params)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    private Map<String, Object> postParams(AdminRequests.PostForm form, LocalizedText[] parts,
                                           PostRefs refs) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("slug", form.slug());
        params.put("type", form.type());
        params.put("title", json.writeText(parts[0]));
        params.put("intro", json.writeText(parts[1]));
        params.put("body", json.writeText(parts[2]));
        params.put("eventAt", form.eventAt() == null ? null : java.sql.Timestamp.from(form.eventAt()));
        params.put("eventEndAt", form.eventEndAt() == null
                ? null : java.sql.Timestamp.from(form.eventEndAt()));
        params.put("place", blankToNull(form.place()));
        params.put("book", refs.bookId());
        params.put("author", refs.authorId());
        params.put("image", refs.imageFileId());
        params.put("status", form.status());
        return params;
    }

    // ---------------------------------------------------------------- pages

    public List<AdminDtos.PageRow> pages(String language, List<String> languages) {
        return db.sql("""
                        SELECT public_id, slug, title, status, legal, concept, updated_at
                        FROM pages ORDER BY legal, slug
                        """)
                .query((ResultSet rs, int rowNum) -> {
                    LocalizedText title = json.readText(rs.getString("title"));
                    return new AdminDtos.PageRow(
                            rs.getObject("public_id", UUID.class),
                            rs.getString("slug"),
                            title.in(language),
                            rs.getString("status"),
                            rs.getBoolean("legal"),
                            rs.getBoolean("concept"),
                            title.missing(languages),
                            rs.getTimestamp("updated_at").toInstant());
                })
                .list();
    }

    public Optional<AdminDtos.PageDetail> page(long id, List<String> languages) {
        return db.sql("""
                        SELECT public_id, slug, title, body, legal, concept, status, updated_at
                        FROM pages WHERE id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.PageDetail(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        text(rs, "title", languages),
                        text(rs, "body", languages),
                        rs.getBoolean("legal"),
                        rs.getBoolean("concept"),
                        rs.getString("status"),
                        rs.getTimestamp("updated_at").toInstant()))
                .optional();
    }

    public long insertPage(AdminRequests.PageForm form, LocalizedText title, LocalizedText body) {
        return db.sql("""
                        INSERT INTO pages (slug, title, body, legal, concept, status)
                        VALUES (:slug, CAST(:title AS jsonb), CAST(:body AS jsonb), :legal, :concept, :status)
                        RETURNING id
                        """)
                .params(pageParams(form, title, body))
                .query(Long.class)
                .single();
    }

    public void updatePage(long id, AdminRequests.PageForm form, LocalizedText title, LocalizedText body) {
        Map<String, Object> params = pageParams(form, title, body);
        params.put("id", id);
        int changed = db.sql("""
                        UPDATE pages SET slug = :slug, title = CAST(:title AS jsonb),
                               body = CAST(:body AS jsonb), legal = :legal, concept = :concept,
                               status = :status, updated_at = now()
                        WHERE id = :id
                        """)
                .params(params)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    private Map<String, Object> pageParams(AdminRequests.PageForm form, LocalizedText title,
                                           LocalizedText body) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("slug", form.slug());
        params.put("title", json.writeText(title));
        params.put("body", json.writeText(body));
        params.put("legal", form.legal());
        params.put("concept", form.concept());
        params.put("status", form.status());
        return params;
    }

    // ---------------------------------------------------------------- messages

    public List<AdminDtos.MessageRow> messages(boolean openOnly) {
        return db.sql("""
                        SELECT m.public_id, m.name, m.email, m.phone, m.subject, m.message, m.kind,
                               m.locale,
                               m.created_at, m.handled_at, u.email AS handled_by
                        FROM contact_messages m
                        LEFT JOIN users u ON u.id = m.handled_by
                        WHERE NOT :openOnly OR m.handled_at IS NULL
                        ORDER BY m.created_at DESC
                        LIMIT 200
                        """)
                .param("openOnly", openOnly)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.MessageRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("name"),
                        rs.getString("email"),
                        rs.getString("phone"),
                        rs.getString("subject"),
                        rs.getString("message"),
                        rs.getString("kind"),
                        rs.getString("locale"),
                        rs.getTimestamp("created_at").toInstant(),
                        instant(rs, "handled_at"),
                        rs.getString("handled_by")))
                .list();
    }

    public void handleMessage(long id, long staffUserId) {
        int changed = db.sql("""
                        UPDATE contact_messages SET handled_at = now(), handled_by = :by
                        WHERE id = :id AND handled_at IS NULL
                        """)
                .param("id", id)
                .param("by", staffUserId)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    /** Whether this message has been handled; empty when there is no such message. */
    public Optional<Boolean> messageHandled(long id) {
        return db.sql("SELECT handled_at IS NOT NULL FROM contact_messages WHERE id = :id")
                .param("id", id)
                .query(Boolean.class)
                .optional();
    }

    public void deleteMessage(long id) {
        removeOne("DELETE FROM contact_messages WHERE id = :id", id);
    }

    public void deleteReview(long id) {
        removeOne("DELETE FROM reviews WHERE id = :id", id);
    }

    public void deletePost(long id) {
        removeOne("DELETE FROM posts WHERE id = :id", id);
    }

    private void removeOne(String sql, long id) {
        if (db.sql(sql).param("id", id).update() == 0) {
            throw ApiException.notFound();
        }
    }

    public int countOpenMessages() {
        return db.sql("SELECT count(*) FROM contact_messages WHERE handled_at IS NULL")
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- reviews

    public List<AdminDtos.ReviewRow> reviews(String status, String language, int limit) {
        return db.sql("""
                        SELECT r.public_id, b.public_id AS book_public_id, b.title AS book_title,
                               b.slug AS book_slug,
                               COALESCE(NULLIF(trim(concat_ws(' ', u.first_name, u.last_name)), ''),
                                        u.email) AS reader,
                               r.rating, r.title, r.body, r.status, r.created_at
                        FROM reviews r
                        JOIN books b ON b.id = r.book_id
                        JOIN users u ON u.id = r.user_id
                        WHERE CAST(:status AS text) IS NULL OR r.status = :status
                        ORDER BY r.created_at DESC
                        LIMIT :limit
                        """)
                .param("status", status)
                .param("limit", limit)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.ReviewRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("book_public_id", UUID.class),
                        json.readText(rs.getString("book_title")).in(language),
                        rs.getString("book_slug"),
                        rs.getString("reader"),
                        rs.getInt("rating"),
                        rs.getString("title"),
                        rs.getString("body"),
                        rs.getString("status"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public void decideReview(long id, boolean approve, long staffUserId) {
        int changed = db.sql("""
                        UPDATE reviews
                        SET status = :status,
                            approved_at = CASE WHEN :approve THEN now() ELSE NULL END,
                            approved_by = :by
                        WHERE id = :id
                        """)
                .param("status", approve ? "APPROVED" : "REJECTED")
                .param("approve", approve)
                .param("by", staffUserId)
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    public int countPendingReviews() {
        return db.sql("SELECT count(*) FROM reviews WHERE status = 'PENDING'")
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- newsletter

    public List<AdminDtos.SubscriberRow> subscribers(boolean activeOnly) {
        return db.sql("""
                        SELECT public_id, email, name, locale, wants_books, wants_events, wants_offers,
                               confirmed_at, unsubscribed_at, created_at
                        FROM newsletter_subscribers
                        WHERE NOT :activeOnly
                           OR (confirmed_at IS NOT NULL AND unsubscribed_at IS NULL)
                        ORDER BY created_at DESC
                        LIMIT 500
                        """)
                .param("activeOnly", activeOnly)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.SubscriberRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("email"),
                        rs.getString("name"),
                        rs.getString("locale"),
                        rs.getBoolean("wants_books"),
                        rs.getBoolean("wants_events"),
                        rs.getBoolean("wants_offers"),
                        rs.getTimestamp("confirmed_at") != null,
                        rs.getTimestamp("unsubscribed_at") != null,
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    /** Taking somebody off the list is never a delete: the row keeps the date it happened. */
    public void unsubscribe(long id) {
        int changed = db.sql("""
                        UPDATE newsletter_subscribers SET unsubscribed_at = now()
                        WHERE id = :id AND unsubscribed_at IS NULL
                        """)
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    // ---------------------------------------------------------------- mapping

    private AdminDtos.TextInLanguages text(ResultSet rs, String column, List<String> languages)
            throws SQLException {
        return AdminDtos.TextInLanguages.of(json.readText(rs.getString(column)), languages);
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        java.sql.Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
