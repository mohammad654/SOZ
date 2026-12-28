package nl.sozpublishing.api.account;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.storage.FileUrls;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Everything a reader may read or change about their own account. The user id is part of every
 * query, so another reader's row is not refused but simply never found (§11).
 */
@Repository
public class AccountRepository {

    private final JdbcClient db;
    private final Json json;

    public AccountRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- profile

    public Optional<AccountDtos.Profile> findProfile(long me) {
        return db.sql("""
                        SELECT email, role, first_name, last_name, phone, address_line1, address_line2,
                               postal_code, city, country, locale, email_verified_at,
                               marketing_consent_at, created_at
                        FROM users
                        WHERE id = :me AND anonymised_at IS NULL
                        """)
                .param("me", me)
                .query((ResultSet rs, int rowNum) -> new AccountDtos.Profile(
                        rs.getString("email"),
                        rs.getString("role"),
                        rs.getString("first_name"),
                        rs.getString("last_name"),
                        rs.getString("phone"),
                        rs.getString("address_line1"),
                        rs.getString("address_line2"),
                        rs.getString("postal_code"),
                        rs.getString("city"),
                        rs.getString("country"),
                        rs.getString("locale"),
                        rs.getTimestamp("email_verified_at") != null,
                        instant(rs, "created_at"),
                        null))
                .optional();
    }

    public void updateProfile(long me, AccountRequests.ProfileUpdate update, String locale) {
        db.sql("""
                UPDATE users
                SET first_name = :firstName, last_name = :lastName, phone = :phone,
                    address_line1 = :address1, address_line2 = :address2, postal_code = :postalCode,
                    city = :city, country = :country, locale = :locale, updated_at = now()
                WHERE id = :me AND anonymised_at IS NULL
                """)
                .param("firstName", blankToNull(update.firstName()))
                .param("lastName", blankToNull(update.lastName()))
                .param("phone", blankToNull(update.phone()))
                .param("address1", blankToNull(update.addressLine1()))
                .param("address2", blankToNull(update.addressLine2()))
                .param("postalCode", blankToNull(update.postalCode()))
                .param("city", blankToNull(update.city()))
                .param("country", update.country() == null || update.country().isBlank()
                        ? null : update.country().toUpperCase())
                .param("locale", locale)
                .param("me", me)
                .update();
    }

    // ---------------------------------------------------------------- mail choices

    public AccountDtos.MailChoices mailChoices(long me, String email) {
        Optional<AccountDtos.MailChoices> subscriber = db.sql("""
                        SELECT wants_books, wants_events, wants_offers, confirmed_at, unsubscribed_at,
                               consent_at
                        FROM newsletter_subscribers
                        WHERE lower(email) = lower(:email)
                        ORDER BY id DESC
                        LIMIT 1
                        """)
                .param("email", email)
                .query((ResultSet rs, int rowNum) -> new AccountDtos.MailChoices(
                        rs.getTimestamp("confirmed_at") != null && rs.getTimestamp("unsubscribed_at") == null,
                        rs.getBoolean("wants_books"),
                        rs.getBoolean("wants_events"),
                        rs.getBoolean("wants_offers"),
                        false,
                        instant(rs, "consent_at")))
                .optional();

        boolean consent = db.sql("SELECT marketing_consent_at IS NOT NULL FROM users WHERE id = :me")
                .param("me", me)
                .query(Boolean.class)
                .optional()
                .orElse(false);

        AccountDtos.MailChoices found = subscriber.orElse(
                new AccountDtos.MailChoices(false, true, true, false, false, null));
        return new AccountDtos.MailChoices(found.subscribed(), found.wantsBooks(), found.wantsEvents(),
                found.wantsOffers(), consent, found.consentAt());
    }

    /** Saves the three interests, and the consent with the date and the text that was shown (§13). */
    public void saveMailChoices(long me, String email, String locale, AccountRequests.MailChoices choices,
                                String consentText) {
        db.sql("""
                UPDATE users
                SET marketing_consent_at = CASE WHEN :consent THEN COALESCE(marketing_consent_at, now()) END,
                    marketing_consent_text = CASE WHEN :consent THEN :consentText END,
                    updated_at = now()
                WHERE id = :me
                """)
                .param("consent", choices.marketingConsent())
                .param("consentText", consentText)
                .param("me", me)
                .update();

        int updated = db.sql("""
                UPDATE newsletter_subscribers
                SET wants_books = :books, wants_events = :events, wants_offers = :offers,
                    locale = :locale,
                    confirmed_at = CASE WHEN :consent THEN COALESCE(confirmed_at, now()) ELSE confirmed_at END,
                    unsubscribed_at = CASE WHEN :consent THEN NULL ELSE COALESCE(unsubscribed_at, now()) END,
                    consent_at = CASE WHEN :consent THEN COALESCE(consent_at, now()) ELSE consent_at END,
                    consent_text = CASE WHEN :consent THEN :consentText ELSE consent_text END
                WHERE lower(email) = lower(:email)
                """)
                .param("books", choices.wantsBooks())
                .param("events", choices.wantsEvents())
                .param("offers", choices.wantsOffers())
                .param("locale", locale)
                .param("consent", choices.marketingConsent())
                .param("consentText", consentText)
                .param("email", email)
                .update();

        if (updated == 0 && choices.marketingConsent()) {
            db.sql("""
                    INSERT INTO newsletter_subscribers (email, locale, wants_books, wants_events,
                                                        wants_offers, confirmed_at, consent_at, consent_text)
                    VALUES (:email, :locale, :books, :events, :offers, now(), now(), :consentText)
                    """)
                    .param("email", email)
                    .param("locale", locale)
                    .param("books", choices.wantsBooks())
                    .param("events", choices.wantsEvents())
                    .param("offers", choices.wantsOffers())
                    .param("consentText", consentText)
                    .update();
        }
    }

    // ---------------------------------------------------------------- orders

    public List<AccountDtos.OrderSummary> orders(long me, PageQuery page) {
        return db.sql("""
                        SELECT o.number, o.token, o.status, o.total, o.created_at, o.paid_at, o.shipped_at,
                               o.delivered_at, o.tracking_code, o.carrier,
                               COALESCE((SELECT sum(i.quantity) FROM order_items i WHERE i.order_id = o.id), 0)
                                   AS copies
                        FROM orders o
                        WHERE o.user_id = :me
                        ORDER BY o.created_at DESC
                        LIMIT :size OFFSET :offset
                        """)
                .param("me", me)
                .param("size", page.size())
                .param("offset", page.offset())
                .query(this::mapOrder)
                .list();
    }

    public long countOrders(long me) {
        return db.sql("SELECT count(*) FROM orders WHERE user_id = :me")
                .param("me", me)
                .query(Long.class)
                .single();
    }

    public Optional<AccountDtos.OrderSummary> order(long me, String number) {
        return db.sql("""
                        SELECT o.number, o.token, o.status, o.total, o.created_at, o.paid_at, o.shipped_at,
                               o.delivered_at, o.tracking_code, o.carrier,
                               COALESCE((SELECT sum(i.quantity) FROM order_items i WHERE i.order_id = o.id), 0)
                                   AS copies
                        FROM orders o
                        WHERE o.user_id = :me AND o.number = :number
                        """)
                .param("me", me)
                .param("number", number)
                .query(this::mapOrder)
                .optional();
    }

    public int countOrdersWithStatus(long me, List<String> statuses) {
        return db.sql("SELECT count(*) FROM orders WHERE user_id = :me AND status IN (:statuses)")
                .param("me", me)
                .param("statuses", statuses)
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- favourites

    public List<AccountDtos.FavouriteBook> favourites(long me, String language) {
        return db.sql("""
                        SELECT b.public_id, b.slug, b.title::text AS title, b.price, b.sale_price,
                               b.stock, b.status,
                               (SELECT public_id FROM stored_files WHERE id = b.cover_file_id)
                                   AS cover_file_id,
                               f.created_at,
                               COALESCE((SELECT string_agg(a.name, ', ' ORDER BY ba.sort_order)
                                         FROM book_authors ba JOIN authors a ON a.id = ba.author_id
                                         WHERE ba.book_id = b.id), '') AS authors
                        FROM favourites f
                        JOIN books b ON b.id = f.book_id
                        WHERE f.user_id = :me
                        ORDER BY f.created_at DESC
                        """)
                .param("me", me)
                .query((ResultSet rs, int rowNum) -> {
                    LocalizedText title = json.readText(rs.getString("title"));
                    boolean orderable = "PUBLISHED".equals(rs.getString("status")) && rs.getInt("stock") > 0;
                    return new AccountDtos.FavouriteBook(
                            rs.getObject("public_id", UUID.class),
                            rs.getString("slug"),
                            title.in(language),
                            title.languageUsedFor(language),
                            rs.getString("authors"),
                            FileUrls.publicFile(rs.getObject("cover_file_id", UUID.class)),
                            rs.getBigDecimal("price"),
                            rs.getBigDecimal("sale_price"),
                            orderable ? "IN_STOCK"
                                    : "COMING_SOON".equals(rs.getString("status")) ? "COMING_SOON" : "SOLD_OUT",
                            instant(rs, "created_at"));
                })
                .list();
    }

    /** A book that is not in the catalogue cannot be a favourite, so the answer is 404. */
    public boolean addFavourite(long me, long bookId) {
        Boolean known = db.sql("SELECT EXISTS (SELECT 1 FROM books WHERE id = :bookId)")
                .param("bookId", bookId)
                .query(Boolean.class)
                .single();
        if (!Boolean.TRUE.equals(known)) {
            return false;
        }
        db.sql("""
                INSERT INTO favourites (user_id, book_id) VALUES (:me, :bookId)
                ON CONFLICT (user_id, book_id) DO NOTHING
                """)
                .param("me", me)
                .param("bookId", bookId)
                .update();
        return true;
    }

    public void removeFavourite(long me, long bookId) {
        db.sql("DELETE FROM favourites WHERE user_id = :me AND book_id = :bookId")
                .param("me", me)
                .param("bookId", bookId)
                .update();
    }

    public int countFavourites(long me) {
        return db.sql("SELECT count(*) FROM favourites WHERE user_id = :me")
                .param("me", me)
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- reviews

    public List<AccountDtos.MyReview> reviews(long me, String language) {
        return db.sql("""
                        SELECT r.public_id, r.rating, r.title, r.body, r.status, r.created_at,
                               b.slug, b.title::text AS book_title
                        FROM reviews r
                        JOIN books b ON b.id = r.book_id
                        WHERE r.user_id = :me
                        ORDER BY r.created_at DESC
                        """)
                .param("me", me)
                .query((ResultSet rs, int rowNum) -> new AccountDtos.MyReview(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        json.readText(rs.getString("book_title")).in(language),
                        rs.getInt("rating"),
                        rs.getString("title"),
                        rs.getString("body"),
                        rs.getString("status"),
                        instant(rs, "created_at")))
                .list();
    }

    /** A review is only possible for a book the reader has actually paid for. */
    public boolean hasBought(long me, long bookId) {
        return db.sql("""
                        SELECT EXISTS (
                            SELECT 1 FROM orders o
                            JOIN order_items i ON i.order_id = o.id
                            WHERE o.user_id = :me AND i.book_id = :bookId AND o.paid_at IS NOT NULL
                        )
                        """)
                .param("me", me)
                .param("bookId", bookId)
                .query(Boolean.class)
                .single();
    }

    /** One review per reader and book; editing it puts it back in the queue for checking. */
    public void saveReview(long me, long bookId, AccountRequests.ReviewSubmission review) {
        db.sql("""
                INSERT INTO reviews (book_id, user_id, rating, title, body, status)
                VALUES (:bookId, :me, :rating, :title, :body, 'PENDING')
                ON CONFLICT (book_id, user_id) DO UPDATE
                SET rating = excluded.rating, title = excluded.title, body = excluded.body,
                    status = 'PENDING', approved_at = NULL, approved_by = NULL, created_at = now()
                """)
                .param("bookId", bookId)
                .param("me", me)
                .param("rating", review.rating())
                .param("title", blankToNull(review.title()))
                .param("body", blankToNull(review.body()))
                .update();
    }

    /** Ownership is part of the query, so someone else's review is simply not there. */
    public boolean removeReview(long me, long reviewId) {
        return db.sql("DELETE FROM reviews WHERE id = :id AND user_id = :me")
                .param("id", reviewId)
                .param("me", me)
                .update() == 1;
    }

    public int countReviews(long me) {
        return db.sql("SELECT count(*) FROM reviews WHERE user_id = :me")
                .param("me", me)
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- offers and invitations

    public List<AccountDtos.Offer> offers(String language) {
        List<AccountDtos.Offer> codes = db.sql("""
                        SELECT code, percentage, ends_on
                        FROM discount_codes
                        WHERE active
                          AND (starts_on IS NULL OR starts_on <= current_date)
                          AND (ends_on IS NULL OR ends_on >= current_date)
                          AND (max_uses IS NULL OR used_count < max_uses)
                        ORDER BY ends_on NULLS LAST, code
                        """)
                .query((ResultSet rs, int rowNum) -> new AccountDtos.Offer(
                        "CODE",
                        rs.getString("code"),
                        rs.getBigDecimal("percentage"),
                        rs.getDate("ends_on") == null ? null : rs.getDate("ends_on").toLocalDate(),
                        null, null, null, null))
                .list();

        List<AccountDtos.Offer> sales = db.sql("""
                        SELECT slug, title::text AS title, price, sale_price
                        FROM books
                        WHERE status = 'PUBLISHED' AND sale_price IS NOT NULL AND sale_price < price
                        ORDER BY updated_at DESC
                        LIMIT 12
                        """)
                .query((ResultSet rs, int rowNum) -> new AccountDtos.Offer(
                        "BOOK",
                        null, null, null,
                        rs.getString("slug"),
                        json.readText(rs.getString("title")).in(language),
                        rs.getBigDecimal("price"),
                        rs.getBigDecimal("sale_price")))
                .list();

        return java.util.stream.Stream.concat(codes.stream(), sales.stream()).toList();
    }

    public List<AccountDtos.Invitation> nextEvents(String language, int limit) {
        return db.sql("""
                        SELECT slug, title::text AS title, intro::text AS intro, place, event_at,
                               event_end_at, type
                        FROM posts
                        WHERE published_at IS NOT NULL AND event_at IS NOT NULL AND event_at >= now()
                        ORDER BY event_at
                        LIMIT :limit
                        """)
                .param("limit", limit)
                .query((ResultSet rs, int rowNum) -> {
                    LocalizedText title = json.readText(rs.getString("title"));
                    return new AccountDtos.Invitation(
                            rs.getString("slug"),
                            title.in(language),
                            title.languageUsedFor(language),
                            json.readText(rs.getString("intro")).in(language),
                            rs.getString("place"),
                            instant(rs, "event_at"),
                            instant(rs, "event_end_at"),
                            rs.getString("type"));
                })
                .list();
    }

    // ---------------------------------------------------------------- export and deletion

    public Map<String, Object> exportOf(long me) {
        Map<String, Object> user = db.sql("""
                        SELECT email, role, first_name, last_name, phone, address_line1, address_line2,
                               postal_code, city, country, locale, email_verified_at, marketing_consent_at,
                               marketing_consent_text, created_at, last_sign_in_at
                        FROM users WHERE id = :me
                        """)
                .param("me", me)
                .query()
                .singleRow();

        List<Map<String, Object>> orders = db.sql("""
                        SELECT o.number, o.status, o.total, o.currency, o.created_at, o.paid_at,
                               o.shipped_at, o.delivered_at, o.country, o.postal_code, o.city,
                               o.address_line1, o.address_line2
                        FROM orders o WHERE o.user_id = :me ORDER BY o.created_at
                        """)
                .param("me", me)
                .query()
                .listOfRows();

        List<Map<String, Object>> orderLines = db.sql("""
                        SELECT o.number, i.title, i.quantity, i.unit_price, i.line_total
                        FROM orders o JOIN order_items i ON i.order_id = o.id
                        WHERE o.user_id = :me ORDER BY o.created_at, i.id
                        """)
                .param("me", me)
                .query()
                .listOfRows();

        List<Map<String, Object>> reviews = db.sql("""
                        SELECT b.slug, r.rating, r.title, r.body, r.status, r.created_at
                        FROM reviews r JOIN books b ON b.id = r.book_id
                        WHERE r.user_id = :me ORDER BY r.created_at
                        """)
                .param("me", me)
                .query()
                .listOfRows();

        List<Map<String, Object>> favourites = db.sql("""
                        SELECT b.slug, f.created_at
                        FROM favourites f JOIN books b ON b.id = f.book_id
                        WHERE f.user_id = :me ORDER BY f.created_at
                        """)
                .param("me", me)
                .query()
                .listOfRows();

        List<Map<String, Object>> messages = db.sql("""
                        SELECT subject, message, kind, created_at
                        FROM contact_messages
                        WHERE lower(email) = (SELECT lower(email) FROM users WHERE id = :me)
                        ORDER BY created_at
                        """)
                .param("me", me)
                .query()
                .listOfRows();

        return Map.of(
                "exportedAt", Instant.now().toString(),
                "account", user,
                "orders", orders,
                "orderLines", orderLines,
                "reviews", reviews,
                "favourites", favourites,
                "messages", messages);
    }

    /**
     * Removes the person, keeps the bookkeeping. The account row stays as an empty shell so the
     * numbers of old orders still add up, and the orders lose their link to the person.
     */
    public void anonymise(long me, String newEmail, String lockedPasswordHash, int keepYears) {
        db.sql("""
                UPDATE orders
                SET user_id = NULL,
                    email = :email,
                    first_name = NULL, last_name = NULL, phone = NULL,
                    address_line1 = CASE WHEN created_at < now() - make_interval(years => :years)
                                         THEN NULL ELSE address_line1 END,
                    address_line2 = CASE WHEN created_at < now() - make_interval(years => :years)
                                         THEN NULL ELSE address_line2 END,
                    postal_code = CASE WHEN created_at < now() - make_interval(years => :years)
                                       THEN NULL ELSE postal_code END,
                    city = CASE WHEN created_at < now() - make_interval(years => :years)
                                THEN NULL ELSE city END,
                    anonymised_at = now(),
                    updated_at = now()
                WHERE user_id = :me
                """)
                .param("email", newEmail)
                .param("years", keepYears)
                .param("me", me)
                .update();

        db.sql("DELETE FROM favourites WHERE user_id = :me").param("me", me).update();
        db.sql("DELETE FROM reviews WHERE user_id = :me").param("me", me).update();
        db.sql("DELETE FROM notifications WHERE user_id = :me").param("me", me).update();
        db.sql("DELETE FROM user_tokens WHERE user_id = :me").param("me", me).update();
        db.sql("""
                UPDATE newsletter_subscribers
                SET unsubscribed_at = COALESCE(unsubscribed_at, now())
                WHERE lower(email) = (SELECT lower(email) FROM users WHERE id = :me)
                """)
                .param("me", me)
                .update();

        db.sql("""
                UPDATE users
                SET email = :email, password_hash = :hash, enabled = false, first_name = NULL,
                    last_name = NULL, phone = NULL, address_line1 = NULL, address_line2 = NULL,
                    postal_code = NULL, city = NULL, country = NULL, marketing_consent_at = NULL,
                    marketing_consent_text = NULL, anonymised_at = now(), updated_at = now()
                WHERE id = :me
                """)
                .param("email", newEmail)
                .param("hash", lockedPasswordHash)
                .param("me", me)
                .update();
    }

    private AccountDtos.OrderSummary mapOrder(ResultSet rs, int rowNum) throws SQLException {
        return new AccountDtos.OrderSummary(
                rs.getString("number"),
                rs.getString("token"),
                rs.getString("status"),
                rs.getBigDecimal("total"),
                instant(rs, "created_at"),
                instant(rs, "paid_at"),
                instant(rs, "shipped_at"),
                instant(rs, "delivered_at"),
                rs.getString("tracking_code"),
                rs.getString("carrier"),
                rs.getInt("copies"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
