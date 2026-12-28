package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.db.SortColumns;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.storage.FileUrls;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Every query about books. Plain SQL, named parameters, sort columns from a fixed list. */
@Repository
public class BookRepository {

    static final SortColumns SORT = new SortColumns(Map.of(
            "newest", "b.published_on",
            "title", "b.search_text",
            "price", "b.price",
            "oldest", "b.published_on"),
            "newest");

    private static final String COLUMNS = """
            b.id, b.public_id, b.slug, b.sku, b.language, b.title::text AS title, b.subtitle::text AS subtitle,
            b.summary_short::text AS summary_short, b.summary_long::text AS summary_long,
            b.meta_description::text AS meta_description, b.pages, b.format, b.binding, b.isbn,
            b.published_on, b.price, b.sale_price, b.vat_rate, b.fixed_price, b.stock,
            b.weight_grams, b.status, b.featured,
            (SELECT public_id FROM stored_files WHERE id = b.cover_file_id) AS cover_file_id,
            (SELECT public_id FROM stored_files WHERE id = b.preview_pdf_file_id) AS preview_pdf_file_id,
            b.title_latin, b.publisher, b.edition, b.age_group, b.rtl, b.tags, b.width_mm,
            b.height_mm, b.spine_mm, b.shipping_info, b.cover_alt_text, b.is_new, b.demo_rating,
            b.demo_reviews_count
            """;

    private final JdbcClient db;
    private final Json json;

    public BookRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public Optional<BookRow> findBySlug(String slug, boolean publishedOnly) {
        return db.sql("SELECT " + COLUMNS + " FROM books b WHERE b.slug = :slug"
                        + (publishedOnly ? " AND b.status IN ('PUBLISHED', 'COMING_SOON')" : ""))
                .param("slug", slug)
                .query(this::map)
                .optional();
    }

    public Optional<BookRow> findById(long id) {
        return db.sql("SELECT " + COLUMNS + " FROM books b WHERE b.id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    public List<BookRow> findAllByIds(List<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return db.sql("SELECT " + COLUMNS + " FROM books b WHERE b.id = ANY (:ids)")
                .param("ids", ids.toArray(Long[]::new))
                .query(this::map)
                .list();
    }

    /** The same, asked by the uuids a basket carries (§11). An unknown uuid is simply not there. */
    public List<BookRow> findAllByPublicIds(List<UUID> publicIds) {
        if (publicIds.isEmpty()) {
            return List.of();
        }
        return db.sql("SELECT " + COLUMNS + " FROM books b WHERE b.public_id = ANY (:ids)")
                .param("ids", publicIds.toArray(UUID[]::new))
                .query(this::map)
                .list();
    }

    /**
     * The catalogue with its filters (R4.2). {@code orderableOnly} is what the online store
     * shows; the books page shows everything, sold out and coming soon included.
     */
    public List<BookRow> search(BookQuery query, PageQuery paging) {
        return db.sql("SELECT " + COLUMNS + " FROM books b " + where(query)
                        + " ORDER BY " + SORT.orderBy(paging.sort()) + " NULLS LAST, b.id DESC"
                        + " LIMIT :limit OFFSET :offset")
                .params(parameters(query, paging))
                .query(this::map)
                .list();
    }

    public long count(BookQuery query) {
        Long total = db.sql("SELECT count(*) FROM books b " + where(query))
                .params(parameters(query, null))
                .query(Long.class)
                .single();
        return total == null ? 0 : total;
    }

    public List<BookRow> featured(int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM books b
                         WHERE b.status = 'PUBLISHED' AND b.featured
                         ORDER BY b.published_on DESC NULLS LAST
                         LIMIT :limit
                        """)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    /** The books the catalogue marks as new, newest first (R4.1). */
    public List<BookRow> newest(int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM books b
                         WHERE b.status = 'PUBLISHED' AND b.is_new
                         ORDER BY b.published_on DESC NULLS LAST, b.id DESC
                         LIMIT :limit
                        """)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    /** The books that cost less today than their own price (R4.1). */
    public List<BookRow> onSale(int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM books b
                         WHERE b.status = 'PUBLISHED' AND b.sale_price IS NOT NULL
                         ORDER BY b.published_on DESC NULLS LAST, b.id DESC
                         LIMIT :limit
                        """)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    /** More by the writer of this book, this book itself left out. */
    public List<BookRow> moreByAuthorOf(long bookId, int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM books b
                         WHERE b.id <> :book AND b.status IN ('PUBLISHED', 'COMING_SOON')
                           AND EXISTS (SELECT 1 FROM book_authors mine
                                       JOIN book_authors theirs ON theirs.author_id = mine.author_id
                                       WHERE mine.book_id = :book AND theirs.book_id = b.id)
                         ORDER BY b.published_on DESC NULLS LAST, b.id DESC
                         LIMIT :limit
                        """)
                .param("book", bookId)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    /** Books on the same shelf and in the same language, this book itself left out. */
    public List<BookRow> similarTo(long bookId, String language, int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM books b
                         WHERE b.id <> :book AND b.status IN ('PUBLISHED', 'COMING_SOON')
                           AND b.language = :language
                           AND EXISTS (SELECT 1 FROM book_genres mine
                                       JOIN book_genres theirs ON theirs.genre_id = mine.genre_id
                                       WHERE mine.book_id = :book AND theirs.book_id = b.id)
                         ORDER BY b.published_on DESC NULLS LAST, b.id DESC
                         LIMIT :limit
                        """)
                .param("book", bookId)
                .param("language", language)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    public List<BookRow> byAuthor(long authorId, boolean publishedOnly) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM books b
                         JOIN book_authors ba ON ba.book_id = b.id
                         WHERE ba.author_id = :authorId
                        """ + (publishedOnly ? " AND b.status IN ('PUBLISHED', 'COMING_SOON')" : "")
                        + " ORDER BY b.published_on DESC NULLS LAST")
                .param("authorId", authorId)
                .query(this::map)
                .list();
    }

    /** The authors of a set of books, in one query, so a list never asks per book. */
    public Map<Long, List<PublicBookDto.AuthorRef>> authorsOf(List<Long> bookIds) {
        Map<Long, List<PublicBookDto.AuthorRef>> result = new LinkedHashMap<>();
        if (bookIds.isEmpty()) {
            return result;
        }
        db.sql("""
                        SELECT ba.book_id, a.slug, a.name, a.name_latin
                        FROM book_authors ba
                        JOIN authors a ON a.id = ba.author_id
                        WHERE ba.book_id = ANY (:ids)
                        ORDER BY ba.sort_order, a.name
                        """)
                .param("ids", bookIds.toArray(Long[]::new))
                .query((rs, rowNum) -> Map.entry(rs.getLong("book_id"),
                        new PublicBookDto.AuthorRef(rs.getString("slug"), rs.getString("name"),
                                rs.getString("name_latin"))))
                .list()
                .forEach(entry -> result.computeIfAbsent(entry.getKey(), key -> new ArrayList<>())
                        .add(entry.getValue()));
        return result;
    }

    /**
     * The mockup of a set of books, in one query, for the card that fades to it under the mouse.
     * A book without one is simply not in the answer.
     */
    public Map<Long, String> mockupsOf(List<Long> bookIds) {
        Map<Long, String> result = new LinkedHashMap<>();
        if (bookIds.isEmpty()) {
            return result;
        }
        db.sql("""
                        SELECT bi.book_id,
                               (SELECT public_id FROM stored_files
                                WHERE id = COALESCE(bi.medium_file_id, bi.file_id)) AS file_id
                        FROM book_images bi
                        WHERE bi.kind = 'MOCKUP' AND bi.book_id = ANY (:ids)
                        """)
                .param("ids", bookIds.toArray(Long[]::new))
                .query((rs, rowNum) -> Map.entry(rs.getLong("book_id"),
                        rs.getObject("file_id", UUID.class)))
                .list()
                .forEach(entry -> result.put(entry.getKey(), FileUrls.publicFile(entry.getValue())));
        return result;
    }

    public List<PublicBookDto.GenreRef> genresOf(long bookId, String language) {
        return db.sql("""
                        SELECT g.slug, g.name::text AS name
                        FROM book_genres bg
                        JOIN genres g ON g.id = bg.genre_id
                        WHERE bg.book_id = :bookId
                        ORDER BY g.sort_order
                        """)
                .param("bookId", bookId)
                .query((rs, rowNum) -> new PublicBookDto.GenreRef(rs.getString("slug"),
                        json.readText(rs.getString("name")).in(language)))
                .list();
    }

    /** The gallery of one book: front cover, back cover and mockup, in that order. */
    public List<PublicBookDto.Image> imagesOf(long bookId) {
        return db.sql("""
                        SELECT bi.kind, bi.alt_text,
                               (SELECT public_id FROM stored_files WHERE id = bi.file_id) AS file_id,
                               (SELECT public_id FROM stored_files WHERE id = bi.small_file_id) AS small_file_id,
                               (SELECT public_id FROM stored_files WHERE id = bi.medium_file_id) AS medium_file_id
                        FROM book_images bi
                        WHERE bi.book_id = :bookId
                        ORDER BY bi.sort_order, bi.id
                        """)
                .param("bookId", bookId)
                .query((rs, rowNum) -> new PublicBookDto.Image(
                        rs.getString("kind"),
                        FileUrls.publicFile(rs.getObject("file_id", UUID.class)),
                        FileUrls.publicFile(rs.getObject("small_file_id", UUID.class)),
                        FileUrls.publicFile(rs.getObject("medium_file_id", UUID.class)),
                        rs.getString("alt_text")))
                .list();
    }

    public List<Integer> previewPagesOf(long bookId) {
        return db.sql("SELECT page_number FROM book_preview_pages WHERE book_id = :bookId ORDER BY page_number")
                .param("bookId", bookId)
                .query(Integer.class)
                .list();
    }

    private String where(BookQuery query) {
        StringBuilder sql = new StringBuilder(" WHERE 1 = 1");
        if (query.publishedOnly()) {
            sql.append(" AND b.status IN ('PUBLISHED', 'COMING_SOON')");
        }
        if (query.orderableOnly()) {
            sql.append(" AND b.status = 'PUBLISHED' AND b.stock > 0");
        }
        if (query.status() != null) {
            sql.append(" AND b.status = :status");
        }
        if (query.language() != null) {
            // "other" means: not one of the four languages Soz publishes in (D-01).
            sql.append("other".equals(query.language())
                    ? " AND b.language NOT IN ('ku', 'ar', 'nl', 'en')"
                    : " AND b.language = :language");
        }
        if (query.genreSlug() != null) {
            sql.append(" AND EXISTS (SELECT 1 FROM book_genres bg JOIN genres g ON g.id = bg.genre_id"
                    + " WHERE bg.book_id = b.id AND g.slug = :genre)");
        }
        if (query.authorSlug() != null) {
            sql.append(" AND EXISTS (SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id"
                    + " WHERE ba.book_id = b.id AND a.slug = :author)");
        }
        if (query.binding() != null) {
            sql.append(" AND b.binding = :binding");
        }
        // The price a visitor filters on is the price they would pay today, sale included.
        if (query.minPrice() != null) {
            sql.append(" AND COALESCE(b.sale_price, b.price) >= :minPrice");
        }
        if (query.maxPrice() != null) {
            sql.append(" AND COALESCE(b.sale_price, b.price) <= :maxPrice");
        }
        if (query.normalisedSearch() != null && !query.normalisedSearch().isBlank()) {
            sql.append(" AND b.search_text LIKE :search");
        }
        return sql.toString();
    }

    private Map<String, Object> parameters(BookQuery query, PageQuery paging) {
        Map<String, Object> parameters = new LinkedHashMap<>();
        if (query.status() != null) {
            parameters.put("status", query.status());
        }
        if (query.language() != null && !"other".equals(query.language())) {
            parameters.put("language", query.language());
        }
        if (query.genreSlug() != null) {
            parameters.put("genre", query.genreSlug());
        }
        if (query.authorSlug() != null) {
            parameters.put("author", query.authorSlug());
        }
        if (query.binding() != null) {
            parameters.put("binding", query.binding());
        }
        if (query.minPrice() != null) {
            parameters.put("minPrice", query.minPrice());
        }
        if (query.maxPrice() != null) {
            parameters.put("maxPrice", query.maxPrice());
        }
        if (query.normalisedSearch() != null && !query.normalisedSearch().isBlank()) {
            parameters.put("search", "%" + query.normalisedSearch() + "%");
        }
        if (paging != null) {
            parameters.put("limit", paging.size());
            parameters.put("offset", paging.offset());
        }
        return parameters;
    }

    private BookRow map(ResultSet rs, int rowNum) throws SQLException {
        return new BookRow(
                rs.getLong("id"),
                rs.getObject("public_id", UUID.class),
                rs.getString("slug"),
                rs.getString("sku"),
                rs.getString("language"),
                json.readText(rs.getString("title")),
                json.readText(rs.getString("subtitle")),
                json.readText(rs.getString("summary_short")),
                json.readText(rs.getString("summary_long")),
                json.readText(rs.getString("meta_description")),
                rs.getObject("pages", Integer.class),
                rs.getString("format"),
                rs.getString("binding"),
                rs.getString("isbn"),
                rs.getDate("published_on") == null ? null : rs.getDate("published_on").toLocalDate(),
                rs.getBigDecimal("price"),
                rs.getBigDecimal("sale_price"),
                rs.getBigDecimal("vat_rate"),
                rs.getBoolean("fixed_price"),
                rs.getInt("stock"),
                rs.getInt("weight_grams"),
                rs.getString("status"),
                rs.getBoolean("featured"),
                rs.getObject("cover_file_id", UUID.class),
                rs.getObject("preview_pdf_file_id", UUID.class),
                rs.getString("title_latin"),
                rs.getString("publisher"),
                rs.getString("edition"),
                rs.getString("age_group"),
                rs.getBoolean("rtl"),
                textArray(rs.getArray("tags")),
                rs.getObject("width_mm", Integer.class),
                rs.getObject("height_mm", Integer.class),
                rs.getObject("spine_mm", Integer.class),
                rs.getString("shipping_info"),
                rs.getString("cover_alt_text"),
                rs.getBoolean("is_new"),
                rs.getBigDecimal("demo_rating"),
                rs.getObject("demo_reviews_count", Integer.class));
    }

    private List<String> textArray(java.sql.Array array) throws SQLException {
        return array == null ? List.of() : List.of((String[]) array.getArray());
    }
}
