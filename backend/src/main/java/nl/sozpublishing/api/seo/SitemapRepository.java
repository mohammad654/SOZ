package nl.sozpublishing.api.seo;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

/** What the sitemap needs: the address of everything a visitor may read, and when it changed. */
@Repository
public class SitemapRepository {

    private final JdbcClient db;

    public SitemapRepository(JdbcClient db) {
        this.db = db;
    }

    public List<Entry> books() {
        return db.sql("""
                        SELECT slug, updated_at
                        FROM books
                        WHERE status IN ('PUBLISHED', 'COMING_SOON')
                        ORDER BY updated_at DESC
                        LIMIT 10000
                        """)
                .query(this::entry)
                .list();
    }

    public List<Entry> authors() {
        return db.sql("SELECT slug, updated_at FROM authors WHERE published ORDER BY updated_at DESC LIMIT 10000")
                .query(this::entry)
                .list();
    }

    public List<Entry> posts() {
        return db.sql("""
                        SELECT slug, updated_at
                        FROM posts
                        WHERE status = 'PUBLISHED'
                        ORDER BY updated_at DESC
                        LIMIT 10000
                        """)
                .query(this::entry)
                .list();
    }

    public List<Entry> pages() {
        return db.sql("""
                        SELECT slug, updated_at
                        FROM pages
                        WHERE status = 'PUBLISHED'
                        ORDER BY slug
                        LIMIT 10000
                        """)
                .query(this::entry)
                .list();
    }

    private Entry entry(ResultSet rs, int rowNum) throws SQLException {
        Timestamp changed = rs.getTimestamp("updated_at");
        return new Entry(rs.getString("slug"), changed == null ? null : changed.toInstant());
    }

    /** One address in the sitemap: its slug and the day it last changed. */
    public record Entry(String slug, Instant updatedAt) {
    }
}
