package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.db.Json;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/** Every query about authors. */
@Repository
public class AuthorRepository {

    private static final String COLUMNS = """
            a.id, a.slug, a.name, a.user_id, a.photo_file_id, a.bio::text AS bio, a.languages,
            a.country, a.website, a.published, a.sort_name
            """;

    private final JdbcClient db;
    private final Json json;

    public AuthorRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public Optional<AuthorRow> findBySlug(String slug, boolean publishedOnly) {
        return db.sql("SELECT " + COLUMNS + " FROM authors a WHERE a.slug = :slug"
                        + (publishedOnly ? " AND a.published" : ""))
                .param("slug", slug)
                .query(this::map)
                .optional();
    }

    public Optional<AuthorRow> findById(long id) {
        return db.sql("SELECT " + COLUMNS + " FROM authors a WHERE a.id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    /** The author profile that belongs to a writer account, or nothing when staff has not linked one yet. */
    public Optional<AuthorRow> findByUserId(long userId) {
        return db.sql("SELECT " + COLUMNS + " FROM authors a WHERE a.user_id = :userId")
                .param("userId", userId)
                .query(this::map)
                .optional();
    }

    public List<AuthorRow> findPublished(String search, int limit, int offset) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM authors a
                         WHERE a.published
                           AND (CAST(:search AS text) IS NULL OR lower(a.name) LIKE :like)
                         ORDER BY coalesce(a.sort_name, a.name)
                         LIMIT :limit OFFSET :offset
                        """)
                .param("search", search)
                .param("like", search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%")
                .param("limit", limit)
                .param("offset", offset)
                .query(this::map)
                .list();
    }

    public long countPublished(String search) {
        Long count = db.sql("""
                        SELECT count(*) FROM authors a
                        WHERE a.published AND (CAST(:search AS text) IS NULL OR lower(a.name) LIKE :like)
                        """)
                .param("search", search)
                .param("like", search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%")
                .query(Long.class)
                .single();
        return count == null ? 0 : count;
    }

    public List<AuthorRow> findAll(String search, int limit, int offset) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM authors a
                         WHERE (CAST(:search AS text) IS NULL OR lower(a.name) LIKE :like)
                         ORDER BY coalesce(a.sort_name, a.name)
                         LIMIT :limit OFFSET :offset
                        """)
                .param("search", search)
                .param("like", search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%")
                .param("limit", limit)
                .param("offset", offset)
                .query(this::map)
                .list();
    }

    public long countAll(String search) {
        Long count = db.sql("SELECT count(*) FROM authors a WHERE (CAST(:search AS text) IS NULL OR lower(a.name) LIKE :like)")
                .param("search", search)
                .param("like", search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%")
                .query(Long.class)
                .single();
        return count == null ? 0 : count;
    }

    public Map<Long, Integer> publishedBookCounts(List<Long> authorIds) {
        if (authorIds.isEmpty()) {
            return Map.of();
        }
        return db.sql("""
                        SELECT ba.author_id, count(*) AS total
                        FROM book_authors ba
                        JOIN books b ON b.id = ba.book_id AND b.status IN ('PUBLISHED', 'COMING_SOON')
                        WHERE ba.author_id = ANY (:ids)
                        GROUP BY ba.author_id
                        """)
                .param("ids", authorIds.toArray(Long[]::new))
                .query((rs, rowNum) -> Map.entry(rs.getLong("author_id"), rs.getInt("total")))
                .list()
                .stream()
                .collect(java.util.stream.Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    private AuthorRow map(ResultSet rs, int rowNum) throws SQLException {
        Array array = rs.getArray("languages");
        List<String> languages = array == null
                ? List.of()
                : Arrays.asList((String[]) array.getArray());
        return new AuthorRow(
                rs.getLong("id"),
                rs.getString("slug"),
                rs.getString("name"),
                rs.getObject("user_id", Long.class),
                rs.getObject("photo_file_id", Long.class),
                json.readText(rs.getString("bio")),
                languages,
                rs.getString("country"),
                rs.getString("website"),
                rs.getBoolean("published"),
                rs.getString("sort_name"));
    }
}
