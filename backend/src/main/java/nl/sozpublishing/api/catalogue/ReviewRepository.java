package nl.sozpublishing.api.catalogue;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

/**
 * Book reviews (R8.2). One review per reader per book, and a review is shown only after staff
 * has approved it, so nothing unchecked appears next to a book.
 */
@Repository
public class ReviewRepository {

    private static final ZoneId DUTCH = ZoneId.of("Europe/Amsterdam");

    private final JdbcClient db;

    public ReviewRepository(JdbcClient db) {
        this.db = db;
    }

    public List<PublicBookDto.Review> approvedFor(long bookId, int limit) {
        return db.sql("""
                        SELECT r.id, r.rating, r.title, r.body, r.created_at,
                               coalesce(u.first_name, '') AS first_name
                        FROM reviews r
                        JOIN users u ON u.id = r.user_id
                        WHERE r.book_id = :bookId AND r.status = 'APPROVED'
                        ORDER BY r.approved_at DESC
                        LIMIT :limit
                        """)
                .param("bookId", bookId)
                .param("limit", limit)
                .query((rs, rowNum) -> new PublicBookDto.Review(
                        rs.getLong("id"),
                        rs.getInt("rating"),
                        rs.getString("title"),
                        rs.getString("body"),
                        // Only a first name is shown, never an email address or a surname.
                        rs.getString("first_name").isBlank() ? "" : rs.getString("first_name"),
                        rs.getTimestamp("created_at").toInstant().atZone(DUTCH).toLocalDate().toString()))
                .list();
    }

    /** Ratings are only shown when real approved reviews exist (Phase 14, JSON-LD). */
    public PublicBookDto.Rating ratingOf(long bookId) {
        return db.sql("""
                        SELECT count(*) AS total, coalesce(avg(rating), 0) AS average
                        FROM reviews WHERE book_id = :bookId AND status = 'APPROVED'
                        """)
                .param("bookId", bookId)
                .query((rs, rowNum) -> new PublicBookDto.Rating(
                        rs.getBigDecimal("average").setScale(1, RoundingMode.HALF_UP),
                        rs.getInt("total")))
                .single();
    }

    public Optional<Long> findIdByBookAndUser(long bookId, long userId) {
        return db.sql("SELECT id FROM reviews WHERE book_id = :bookId AND user_id = :userId")
                .param("bookId", bookId)
                .param("userId", userId)
                .query(Long.class)
                .optional();
    }

    public long create(long bookId, long userId, int rating, String title, String body) {
        return db.sql("""
                        INSERT INTO reviews (book_id, user_id, rating, title, body, status)
                        VALUES (:bookId, :userId, :rating, :title, :body, 'PENDING')
                        RETURNING id
                        """)
                .param("bookId", bookId)
                .param("userId", userId)
                .param("rating", rating)
                .param("title", title)
                .param("body", body)
                .query(Long.class)
                .single();
    }

    public void update(long id, long userId, int rating, String title, String body) {
        db.sql("""
                        UPDATE reviews
                           SET rating = :rating, title = :title, body = :body,
                               status = 'PENDING', approved_at = NULL, approved_by = NULL
                         WHERE id = :id AND user_id = :userId
                        """)
                .param("rating", rating)
                .param("title", title)
                .param("body", body)
                .param("id", id)
                .param("userId", userId)
                .update();
    }

    public BigDecimal averageOrNull(long bookId) {
        PublicBookDto.Rating rating = ratingOf(bookId);
        return rating.count() == 0 ? null : rating.average();
    }
}
