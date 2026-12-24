package nl.sozpublishing.api.content;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** The written pages: terms, privacy, cookies, returns, payment and company details. */
@Repository
public class PageRepository {

    private final JdbcClient db;
    private final Json json;

    public PageRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public Optional<PageRow> findBySlug(String slug, boolean publishedOnly) {
        return db.sql("""
                        SELECT id, slug, title::text AS title, body::text AS body, legal, concept,
                               status, updated_at
                        FROM pages WHERE slug = :slug
                        """ + (publishedOnly ? " AND status = 'PUBLISHED'" : ""))
                .param("slug", slug)
                .query(this::map)
                .optional();
    }

    public List<PageRow> findAll() {
        return db.sql("""
                        SELECT id, slug, title::text AS title, body::text AS body, legal, concept,
                               status, updated_at
                        FROM pages ORDER BY legal DESC, slug
                        """)
                .query(this::map)
                .list();
    }

    public void save(long id, LocalizedText title, LocalizedText body, boolean concept, String status) {
        db.sql("""
                        UPDATE pages
                           SET title = CAST(:title AS jsonb), body = CAST(:body AS jsonb),
                               concept = :concept, status = :status, updated_at = now()
                         WHERE id = :id
                        """)
                .param("title", json.writeText(title))
                .param("body", json.writeText(body))
                .param("concept", concept)
                .param("status", status)
                .param("id", id)
                .update();
    }

    private PageRow map(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new PageRow(
                rs.getLong("id"),
                rs.getString("slug"),
                json.readText(rs.getString("title")),
                json.readText(rs.getString("body")),
                rs.getBoolean("legal"),
                rs.getBoolean("concept"),
                rs.getString("status"),
                rs.getTimestamp("updated_at").toInstant());
    }

    /** A page with its text in every language. */
    public record PageRow(long id, String slug, LocalizedText title, LocalizedText body,
                          boolean legal, boolean concept, String status, Instant updatedAt) {
    }
}
