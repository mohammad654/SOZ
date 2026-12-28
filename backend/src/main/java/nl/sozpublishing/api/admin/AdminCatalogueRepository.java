package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.catalogue.SearchText;
import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.db.SortColumns;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Books, authors, genres and stock, as staff may read and change them (§11, STAFF row). */
@Repository
public class AdminCatalogueRepository {

    private static final SortColumns BOOK_SORT = new SortColumns(Map.of(
            "updated", "b.updated_at",
            "title", "b.search_text",
            "price", "b.price",
            "stock", "b.stock",
            "published", "b.published_on"), "updated");

    private final JdbcClient db;
    private final Json json;

    public AdminCatalogueRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- books

    public long countBooks(String status, String search, String bookLanguage, Long genreId) {
        return db.sql("""
                        SELECT count(*) FROM books b
                        WHERE (CAST(:status AS text) IS NULL OR b.status = :status)
                          AND (CAST(:search AS text) IS NULL OR b.search_text LIKE :searchLike)
                          AND (CAST(:bookLang AS text) IS NULL OR b.language = :bookLang)
                          AND (CAST(:genre AS bigint) IS NULL OR EXISTS (
                                SELECT 1 FROM book_genres bg
                                WHERE bg.book_id = b.id AND bg.genre_id = :genre))
                        """)
                .param("status", status)
                .param("search", search)
                .param("searchLike", searchPattern(search))
                .param("bookLang", bookLanguage)
                .param("genre", genreId)
                .query(Long.class)
                .single();
    }

    /**
     * How many books stand in each status, for the row of counts above the list; the counts are
     * made in the database, never by reading the rows.
     */
    public List<AdminDtos.StatusCount> booksByStatus() {
        return db.sql("""
                        SELECT status, count(*) AS books
                        FROM books
                        GROUP BY status
                        ORDER BY count(*) DESC, status
                        """)
                .query((ResultSet rs, int rowNum) ->
                        new AdminDtos.StatusCount(rs.getString("status"), rs.getInt("books")))
                .list();
    }

    public List<AdminDtos.BookRow> books(String status, String search, String bookLanguage,
                                         Long genreId, PageQuery paging, String language) {
        return db.sql("""
                        SELECT b.public_id, b.slug, b.title, b.language, b.status, b.price, b.sale_price,
                               b.stock, b.featured, b.published_on, b.updated_at,
                               COALESCE(string_agg(a.name, ', ' ORDER BY ba.sort_order), '') AS authors
                        FROM books b
                        LEFT JOIN book_authors ba ON ba.book_id = b.id
                        LEFT JOIN authors a ON a.id = ba.author_id
                        WHERE (CAST(:status AS text) IS NULL OR b.status = :status)
                          AND (CAST(:search AS text) IS NULL OR b.search_text LIKE :searchLike)
                          AND (CAST(:bookLang AS text) IS NULL OR b.language = :bookLang)
                          AND (CAST(:genre AS bigint) IS NULL OR EXISTS (
                                SELECT 1 FROM book_genres bg
                                WHERE bg.book_id = b.id AND bg.genre_id = :genre))
                        GROUP BY b.id
                        ORDER BY %s
                        LIMIT :size OFFSET :offset
                        """.formatted(BOOK_SORT.orderBy(paging.sort())))
                .param("status", status)
                .param("search", search)
                .param("searchLike", searchPattern(search))
                .param("bookLang", bookLanguage)
                .param("genre", genreId)
                .param("size", paging.size())
                .param("offset", paging.offset())
                .query((ResultSet rs, int rowNum) -> new AdminDtos.BookRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        json.readText(rs.getString("title")).in(language),
                        rs.getString("language"),
                        rs.getString("status"),
                        rs.getBigDecimal("price"),
                        rs.getBigDecimal("sale_price"),
                        rs.getInt("stock"),
                        rs.getBoolean("featured"),
                        date(rs, "published_on"),
                        rs.getString("authors"),
                        rs.getTimestamp("updated_at").toInstant()))
                .list();
    }

    public Optional<AdminDtos.BookDetail> book(long id, List<String> languages) {
        List<Integer> preview = previewPages(id);
        List<UUID> authorIds = authorIdsOf(id);
        List<UUID> genreIds = genreIdsOf(id);
        return db.sql("""
                        SELECT public_id, slug, language, title, subtitle, summary_short, summary_long,
                               meta_description, pages, format, binding, isbn, published_on, price,
                               sale_price, vat_rate, fixed_price, stock, weight_grams, status, featured,
                               (SELECT public_id FROM stored_files WHERE id = books.cover_file_id)
                                   AS cover_file_id,
                               (SELECT public_id FROM stored_files WHERE id = books.preview_pdf_file_id)
                                   AS preview_pdf_file_id
                        FROM books WHERE id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.BookDetail(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        rs.getString("language"),
                        text(rs, "title", languages),
                        text(rs, "subtitle", languages),
                        text(rs, "summary_short", languages),
                        text(rs, "summary_long", languages),
                        text(rs, "meta_description", languages),
                        rs.getObject("pages", Integer.class),
                        rs.getString("format"),
                        rs.getString("binding"),
                        rs.getString("isbn"),
                        date(rs, "published_on"),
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
                        preview,
                        authorIds,
                        genreIds))
                .optional();
    }

    public List<Integer> previewPages(long bookId) {
        return db.sql("SELECT page_number FROM book_preview_pages WHERE book_id = :id ORDER BY page_number")
                .param("id", bookId)
                .query(Integer.class)
                .list();
    }

    public List<UUID> authorIdsOf(long bookId) {
        return db.sql("""
                        SELECT a.public_id FROM book_authors ba
                        JOIN authors a ON a.id = ba.author_id
                        WHERE ba.book_id = :id ORDER BY ba.sort_order
                        """)
                .param("id", bookId)
                .query(UUID.class)
                .list();
    }

    public List<UUID> genreIdsOf(long bookId) {
        return db.sql("""
                        SELECT g.public_id FROM book_genres bg
                        JOIN genres g ON g.id = bg.genre_id
                        WHERE bg.book_id = :id ORDER BY bg.genre_id
                        """)
                .param("id", bookId)
                .query(UUID.class)
                .list();
    }

    public long insertBook(AdminRequests.BookForm form, LocalizedText[] texts, String searchText,
                           BookFiles files) {
        return db.sql("""
                        INSERT INTO books (slug, language, title, subtitle, summary_short, summary_long,
                                           meta_description, pages, format, binding, isbn, published_on,
                                           price, sale_price, vat_rate, fixed_price, weight_grams,
                                           status, featured, cover_file_id, preview_pdf_file_id, search_text)
                        VALUES (:slug, :language, CAST(:title AS jsonb), CAST(:subtitle AS jsonb),
                                CAST(:summaryShort AS jsonb), CAST(:summaryLong AS jsonb),
                                CAST(:meta AS jsonb), :pages, :format, :binding, :isbn, :publishedOn,
                                :price, :salePrice, :vatRate, :fixedPrice, :weight, :status, :featured,
                                :cover, :previewPdf, :searchText)
                        RETURNING id
                        """)
                .params(bookParams(form, texts, searchText, files))
                .query(Long.class)
                .single();
    }

    /** The two files of a book, already turned from their uuid into the key inside the database. */
    public record BookFiles(Long coverFileId, Long previewPdfFileId) {
    }

    public void updateBook(long id, AdminRequests.BookForm form, LocalizedText[] texts,
                           String searchText, BookFiles files) {
        int changed = db.sql("""
                        UPDATE books SET slug = :slug, language = :language, title = CAST(:title AS jsonb),
                               subtitle = CAST(:subtitle AS jsonb),
                               summary_short = CAST(:summaryShort AS jsonb),
                               summary_long = CAST(:summaryLong AS jsonb),
                               meta_description = CAST(:meta AS jsonb), pages = :pages, format = :format,
                               binding = :binding, isbn = :isbn, published_on = :publishedOn,
                               price = :price, sale_price = :salePrice, vat_rate = :vatRate,
                               fixed_price = :fixedPrice, weight_grams = :weight, status = :status,
                               featured = :featured, cover_file_id = :cover,
                               preview_pdf_file_id = :previewPdf, search_text = :searchText,
                               updated_at = now()
                        WHERE id = :id
                        """)
                .params(bookParams(form, texts, searchText, files))
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    private Map<String, Object> bookParams(AdminRequests.BookForm form, LocalizedText[] texts,
                                           String searchText, BookFiles files) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("slug", form.slug());
        params.put("language", form.language());
        params.put("title", json.writeText(texts[0]));
        params.put("subtitle", json.writeText(texts[1]));
        params.put("summaryShort", json.writeText(texts[2]));
        params.put("summaryLong", json.writeText(texts[3]));
        params.put("meta", json.writeText(texts[4]));
        params.put("pages", form.pages());
        params.put("format", blankToNull(form.format()));
        params.put("binding", blankToNull(form.binding()));
        params.put("isbn", blankToNull(form.isbn()));
        params.put("publishedOn", form.publishedOn());
        params.put("price", form.price());
        params.put("salePrice", form.salePrice());
        params.put("vatRate", form.vatRate());
        params.put("fixedPrice", form.fixedPrice());
        params.put("weight", form.weightGrams());
        params.put("status", form.status());
        params.put("featured", form.featured());
        params.put("cover", files.coverFileId());
        params.put("previewPdf", files.previewPdfFileId());
        params.put("searchText", searchText);
        return params;
    }

    public void setBookStatus(long id, String status) {
        int changed = db.sql("UPDATE books SET status = :status, updated_at = now() WHERE id = :id")
                .param("status", status)
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    public void setBookAuthors(long bookId, List<Long> authorIds) {
        db.sql("DELETE FROM book_authors WHERE book_id = :id").param("id", bookId).update();
        for (int index = 0; index < authorIds.size(); index++) {
            db.sql("""
                            INSERT INTO book_authors (book_id, author_id, role, sort_order)
                            VALUES (:book, :author, 'AUTHOR', :order)
                            ON CONFLICT (book_id, author_id) DO UPDATE SET sort_order = :order
                            """)
                    .param("book", bookId)
                    .param("author", authorIds.get(index))
                    .param("order", index)
                    .update();
        }
    }

    public void setBookGenres(long bookId, List<Long> genreIds) {
        db.sql("DELETE FROM book_genres WHERE book_id = :id").param("id", bookId).update();
        for (Long genreId : genreIds) {
            db.sql("""
                            INSERT INTO book_genres (book_id, genre_id) VALUES (:book, :genre)
                            ON CONFLICT DO NOTHING
                            """)
                    .param("book", bookId)
                    .param("genre", genreId)
                    .update();
        }
    }

    /** The one text column the search uses; it is rebuilt from the texts and the author names. */
    public String searchTextFor(LocalizedText title, LocalizedText subtitle, String isbn, List<Long> authorIds) {
        List<String> names = authorIds.isEmpty() ? List.of() : db.sql(
                        "SELECT name FROM authors WHERE id IN (:ids)")
                .param("ids", authorIds)
                .query(String.class)
                .list();
        return SearchText.forBook(
                String.join(" ", title.values().values()),
                String.join(" ", names),
                isbn,
                String.join(" ", subtitle.values().values()));
    }

    // ---------------------------------------------------------------- stock

    public List<AdminDtos.StockRow> stock(String language, int lowerThan, Integer limit) {
        return db.sql("""
                        SELECT public_id, slug, title, stock, status
                        FROM books
                        WHERE stock < :lower AND status <> 'DRAFT'
                        ORDER BY stock, id
                        LIMIT :limit
                        """)
                .param("lower", lowerThan)
                .param("limit", limit == null ? 100 : limit)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.StockRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        json.readText(rs.getString("title")).in(language),
                        rs.getInt("stock"),
                        rs.getString("status")))
                .list();
    }

    public List<AdminDtos.StockRow> allStock(String language) {
        return db.sql("""
                        SELECT public_id, slug, title, stock, status FROM books ORDER BY stock, id LIMIT 500
                        """)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.StockRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        json.readText(rs.getString("title")).in(language),
                        rs.getInt("stock"),
                        rs.getString("status")))
                .list();
    }

    /**
     * Stock only ever moves together with a movement row, and never below zero. The amount is part
     * of the statement, so two staff members at once cannot make it negative.
     */
    public void moveStock(AdminRequests.StockMovementForm form, long bookId, long staffUserId) {
        int changed = db.sql("""
                        UPDATE books SET stock = stock + :quantity, updated_at = now()
                        WHERE id = :id AND stock + :quantity >= 0
                        """)
                .param("quantity", form.quantity())
                .param("id", bookId)
                .update();
        if (changed == 0) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That would put the stock below zero");
        }
        db.sql("""
                        INSERT INTO stock_movements (book_id, quantity, reason, note, created_by)
                        VALUES (:book, :quantity, :reason, :note, :by)
                        """)
                .param("book", bookId)
                .param("quantity", form.quantity())
                .param("reason", form.reason())
                .param("note", blankToNull(form.note()))
                .param("by", staffUserId)
                .update();
    }

    public List<AdminDtos.StockMovementRow> movements(Long bookId, int limit, String language) {
        return db.sql("""
                        SELECT m.public_id, b.public_id AS book_public_id, b.title, m.quantity,
                               m.reason, o.public_id AS order_public_id, m.note,
                               u.email AS by_email, m.created_at
                        FROM stock_movements m
                        JOIN books b ON b.id = m.book_id
                        LEFT JOIN orders o ON o.id = m.order_id
                        LEFT JOIN users u ON u.id = m.created_by
                        WHERE CAST(:book AS bigint) IS NULL OR m.book_id = :book
                        ORDER BY m.created_at DESC
                        LIMIT :limit
                        """)
                .param("book", bookId)
                .param("limit", limit)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.StockMovementRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("book_public_id", UUID.class),
                        json.readText(rs.getString("title")).in(language),
                        rs.getInt("quantity"),
                        rs.getString("reason"),
                        rs.getObject("order_public_id", UUID.class),
                        rs.getString("note"),
                        rs.getString("by_email"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    // ---------------------------------------------------------------- authors

    /** How many authors the house carries. One count, so the first screen asks the table once. */
    public int countAuthors() {
        return db.sql("SELECT count(*) FROM authors")
                .query(Integer.class)
                .single();
    }

    public List<AdminDtos.AuthorRow> authors(String language) {
        return db.sql("""
                        SELECT a.public_id, a.slug, a.name, u.email, a.published, a.languages,
                               a.updated_at, count(ba.book_id) AS books
                        FROM authors a
                        LEFT JOIN users u ON u.id = a.user_id
                        LEFT JOIN book_authors ba ON ba.author_id = a.id
                        GROUP BY a.id, u.email
                        ORDER BY a.sort_name NULLS LAST, a.name
                        LIMIT 500
                        """)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.AuthorRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        rs.getString("name"),
                        rs.getString("email"),
                        rs.getBoolean("published"),
                        rs.getInt("books"),
                        textArray(rs, "languages"),
                        rs.getTimestamp("updated_at").toInstant()))
                .list();
    }

    public Optional<AdminDtos.AuthorDetail> author(long id, List<String> languages) {
        return db.sql("""
                        SELECT a.public_id, a.slug, a.name, u.public_id AS user_public_id, u.email,
                               (SELECT public_id FROM stored_files WHERE id = a.photo_file_id)
                                   AS photo_file_id,
                               a.bio,
                               a.languages, a.country, a.website, a.published, a.sort_name
                        FROM authors a
                        LEFT JOIN users u ON u.id = a.user_id
                        WHERE a.id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.AuthorDetail(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        rs.getString("name"),
                        rs.getObject("user_public_id", UUID.class),
                        rs.getString("email"),
                        rs.getObject("photo_file_id", UUID.class),
                        text(rs, "bio", languages),
                        textArray(rs, "languages"),
                        rs.getString("country"),
                        rs.getString("website"),
                        rs.getBoolean("published"),
                        rs.getString("sort_name")))
                .optional();
    }

    public long insertAuthor(AdminRequests.AuthorForm form, LocalizedText bio, Long userId,
                             Long photoFileId) {
        return db.sql("""
                        INSERT INTO authors (slug, name, user_id, photo_file_id, bio, languages,
                                             country, website, published, sort_name)
                        VALUES (:slug, :name, :user, :photo, CAST(:bio AS jsonb),
                                COALESCE(string_to_array(NULLIF(:languages, ''), ','), '{}'),
                                :country, :website, :published, :sortName)
                        RETURNING id
                        """)
                .params(authorParams(form, bio, userId, photoFileId))
                .query(Long.class)
                .single();
    }

    public void updateAuthor(long id, AdminRequests.AuthorForm form, LocalizedText bio, Long userId,
                             Long photoFileId) {
        int changed = db.sql("""
                        UPDATE authors SET slug = :slug, name = :name, user_id = :user,
                               photo_file_id = :photo, bio = CAST(:bio AS jsonb),
                               languages = COALESCE(string_to_array(NULLIF(:languages, ''), ','), '{}'),
                               country = :country, website = :website, published = :published,
                               sort_name = :sortName, updated_at = now()
                        WHERE id = :id
                        """)
                .params(authorParams(form, bio, userId, photoFileId))
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    private Map<String, Object> authorParams(AdminRequests.AuthorForm form, LocalizedText bio,
                                             Long userId, Long photoFileId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("slug", form.slug());
        params.put("name", form.name());
        params.put("user", userId);
        params.put("photo", photoFileId);
        params.put("bio", json.writeText(bio));
        params.put("languages", form.languages() == null ? "" : String.join(",", form.languages()));
        params.put("country", blankToNull(form.country()));
        params.put("website", blankToNull(form.website()));
        params.put("published", form.published());
        params.put("sortName", blankToNull(form.sortName()));
        return params;
    }

    // ---------------------------------------------------------------- genres

    public List<AdminDtos.GenreRow> genres(List<String> languages) {
        return db.sql("""
                        SELECT g.public_id, g.slug, g.name, g.sort_order, count(bg.book_id) AS books
                        FROM genres g
                        LEFT JOIN book_genres bg ON bg.genre_id = g.id
                        GROUP BY g.id
                        ORDER BY g.sort_order, g.slug
                        """)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.GenreRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        text(rs, "name", languages),
                        rs.getInt("sort_order"),
                        rs.getInt("books")))
                .list();
    }

    public long insertGenre(AdminRequests.GenreForm form, LocalizedText name) {
        return db.sql("""
                        INSERT INTO genres (slug, name, sort_order)
                        VALUES (:slug, CAST(:name AS jsonb), :order)
                        RETURNING id
                        """)
                .param("slug", form.slug())
                .param("name", json.writeText(name))
                .param("order", form.sortOrder())
                .query(Long.class)
                .single();
    }

    public void updateGenre(long id, AdminRequests.GenreForm form, LocalizedText name) {
        int changed = db.sql("""
                        UPDATE genres SET slug = :slug, name = CAST(:name AS jsonb), sort_order = :order
                        WHERE id = :id
                        """)
                .param("slug", form.slug())
                .param("name", json.writeText(name))
                .param("order", form.sortOrder())
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    // ---------------------------------------------------------------- removal

    /**
     * Whether anything still holds this book. The links below all cascade in the database, so a
     * delete would quietly take sales, agreements and stock history with it; the answer here is
     * what keeps that from happening (§6).
     */
    public boolean bookInUse(long id) {
        return db.sql("""
                        SELECT EXISTS (SELECT 1 FROM order_items WHERE book_id = :id)
                            OR EXISTS (SELECT 1 FROM sales WHERE book_id = :id)
                            OR EXISTS (SELECT 1 FROM stock_movements WHERE book_id = :id)
                            OR EXISTS (SELECT 1 FROM agreements WHERE book_id = :id)
                            OR EXISTS (SELECT 1 FROM costs WHERE book_id = :id)
                            OR EXISTS (SELECT 1 FROM royalty_payouts WHERE book_id = :id)
                            OR EXISTS (SELECT 1 FROM projects WHERE book_id = :id)
                        """)
                .param("id", id)
                .query(Boolean.class)
                .single();
    }

    /** Whether anything still holds this author: books, projects, money or papers. */
    public boolean authorInUse(long id) {
        return db.sql("""
                        SELECT EXISTS (SELECT 1 FROM book_authors WHERE author_id = :id)
                            OR EXISTS (SELECT 1 FROM projects WHERE author_id = :id)
                            OR EXISTS (SELECT 1 FROM agreements WHERE author_id = :id)
                            OR EXISTS (SELECT 1 FROM royalty_payouts WHERE author_id = :id)
                            OR EXISTS (SELECT 1 FROM documents WHERE author_id = :id)
                            OR EXISTS (SELECT 1 FROM invoices WHERE author_id = :id)
                        """)
                .param("id", id)
                .query(Boolean.class)
                .single();
    }

    /** Whether a book still stands in this genre. */
    public boolean genreInUse(long id) {
        return db.sql("SELECT EXISTS (SELECT 1 FROM book_genres WHERE genre_id = :id)")
                .param("id", id)
                .query(Boolean.class)
                .single();
    }

    public void deleteBook(long id) {
        removeOne("DELETE FROM books WHERE id = :id", id);
    }

    public void deleteAuthor(long id) {
        removeOne("DELETE FROM authors WHERE id = :id", id);
    }

    public void deleteGenre(long id) {
        removeOne("DELETE FROM genres WHERE id = :id", id);
    }

    private void removeOne(String sql, long id) {
        if (db.sql(sql).param("id", id).update() == 0) {
            throw ApiException.notFound();
        }
    }

    // ---------------------------------------------------------------- helpers

    private AdminDtos.TextInLanguages text(ResultSet rs, String column, List<String> languages)
            throws SQLException {
        return AdminDtos.TextInLanguages.of(json.readText(rs.getString(column)), languages);
    }

    private List<String> textArray(ResultSet rs, String column) throws SQLException {
        java.sql.Array array = rs.getArray(column);
        if (array == null) {
            return List.of();
        }
        return List.of((String[]) array.getArray());
    }

    private java.time.LocalDate date(ResultSet rs, String column) throws SQLException {
        java.sql.Date value = rs.getDate(column);
        return value == null ? null : value.toLocalDate();
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    /** The wildcards live in the parameter, never in the SQL text (§11: named parameters only). */
    /**
     * The column it is matched against holds text that went through {@link SearchText}, where a
     * hyphen, an accent and an Arabic diacritic are all taken out. A term has to take the same
     * road, or "go-live" could never find the book whose stored text reads "go live".
     */
    private static String searchPattern(String search) {
        return search == null ? null : "%" + SearchText.normalise(search) + "%";
    }

}
