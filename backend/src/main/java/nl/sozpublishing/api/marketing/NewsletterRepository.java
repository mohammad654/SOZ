package nl.sozpublishing.api.marketing;

import nl.sozpublishing.api.common.error.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The newsletter list. Taking somebody off the list is never a delete: the row keeps the date it
 * happened, so the same address is not mailed again by accident (§3.7).
 */
@Repository
public class NewsletterRepository {

    /** The three interests of R8.1, each with the column that holds it. */
    private static final Map<String, String> INTEREST_COLUMNS =
            Map.of("BOOKS", "wants_books", "EVENTS", "wants_events", "OFFERS", "wants_offers");

    private final JdbcClient db;

    public NewsletterRepository(JdbcClient db) {
        this.db = db;
    }

    public Optional<Row> byEmail(String email) {
        return db.sql("""
                        SELECT id, email, name, locale, wants_books, wants_events, wants_offers,
                               confirmed_at IS NOT NULL AS confirmed,
                               unsubscribed_at IS NOT NULL AS unsubscribed
                        FROM newsletter_subscribers
                        WHERE lower(email) = lower(:email)
                        """)
                .param("email", email)
                .query((rs, rowNum) -> new Row(
                        rs.getLong("id"),
                        rs.getString("email"),
                        rs.getString("name"),
                        rs.getString("locale"),
                        rs.getBoolean("wants_books"),
                        rs.getBoolean("wants_events"),
                        rs.getBoolean("wants_offers"),
                        rs.getBoolean("confirmed"),
                        rs.getBoolean("unsubscribed")))
                .optional();
    }

    /**
     * Writes the sign-up. An address that is already on the list keeps its confirmation; one that
     * had left must confirm again, so a stopped subscription never restarts on its own.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public long save(String email, String name, String locale, boolean wantsBooks, boolean wantsEvents,
                     boolean wantsOffers, String consentText) {
        return db.sql("""
                        INSERT INTO newsletter_subscribers (email, name, locale, wants_books, wants_events,
                                                            wants_offers, consent_at, consent_text)
                        VALUES (:email, :name, :locale, :books, :events, :offers, now(), :consentText)
                        ON CONFLICT (lower(email)) DO UPDATE
                           SET name = COALESCE(EXCLUDED.name, newsletter_subscribers.name),
                               locale = EXCLUDED.locale,
                               wants_books = EXCLUDED.wants_books,
                               wants_events = EXCLUDED.wants_events,
                               wants_offers = EXCLUDED.wants_offers,
                               consent_at = EXCLUDED.consent_at,
                               consent_text = EXCLUDED.consent_text,
                               confirmed_at = CASE WHEN newsletter_subscribers.unsubscribed_at IS NULL
                                                   THEN newsletter_subscribers.confirmed_at END,
                               unsubscribed_at = NULL
                        RETURNING id
                        """)
                .param("email", email)
                .param("name", name)
                .param("locale", locale)
                .param("books", wantsBooks)
                .param("events", wantsEvents)
                .param("offers", wantsOffers)
                .param("consentText", consentText)
                .query(Long.class)
                .single();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void confirm(String email) {
        db.sql("""
                        UPDATE newsletter_subscribers
                           SET confirmed_at = COALESCE(confirmed_at, now()), unsubscribed_at = NULL
                         WHERE lower(email) = lower(:email)
                        """)
                .param("email", email)
                .update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void unsubscribe(String email) {
        db.sql("""
                        UPDATE newsletter_subscribers
                           SET unsubscribed_at = COALESCE(unsubscribed_at, now())
                         WHERE lower(email) = lower(:email)
                        """)
                .param("email", email)
                .update();
    }

    /** Everybody who confirmed, has not left, and said yes to this interest (R8.1). */
    public List<Recipient> recipients(String interest) {
        return db.sql("""
                        SELECT id, email, name, locale
                        FROM newsletter_subscribers
                        WHERE confirmed_at IS NOT NULL
                          AND unsubscribed_at IS NULL
                          AND %s
                        ORDER BY id
                        """.formatted(column(interest)))
                .query((rs, rowNum) -> new Recipient(
                        rs.getLong("id"),
                        rs.getString("email"),
                        rs.getString("name"),
                        rs.getString("locale")))
                .list();
    }

    public int audience(String interest) {
        return db.sql("""
                        SELECT count(*)
                        FROM newsletter_subscribers
                        WHERE confirmed_at IS NOT NULL
                          AND unsubscribed_at IS NULL
                          AND %s
                        """.formatted(column(interest)))
                .query(Integer.class)
                .single();
    }

    /** The column name comes from a fixed list, never from the request itself. */
    private String column(String interest) {
        String column = INTEREST_COLUMNS.get(interest);
        if (column == null) {
            throw ApiException.notFound();
        }
        return column;
    }

    /** One address with what it asked for. */
    public record Row(
            long id,
            String email,
            String name,
            String locale,
            boolean wantsBooks,
            boolean wantsEvents,
            boolean wantsOffers,
            boolean confirmed,
            boolean unsubscribed) {
    }

    /** Who a campaign goes to, and in which language. */
    public record Recipient(long id, String email, String name, String locale) {
    }
}
