package nl.sozpublishing.api.common.mail;

import nl.sozpublishing.api.common.db.SqlTime;
import nl.sozpublishing.api.common.error.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Mail goes into a table first, inside the same transaction as the change it belongs to. Nothing
 * is lost when sending fails, and no request waits for a mail server (§5).
 */
@Service
public class MailOutbox {

    private final JdbcClient db;

    public MailOutbox(JdbcClient db) {
        this.db = db;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public long queue(String toAddress, String subject, String bodyText, String bodyHtml,
                      String language, String template) {
        return db.sql("""
                        INSERT INTO mail_outbox (to_address, subject, body_text, body_html, language,
                                                 template, attempts, created_at)
                        VALUES (:to, :subject, :text, :html, :language, :template, 0, :now)
                        RETURNING id
                        """)
                .param("to", toAddress)
                .param("subject", subject)
                .param("text", bodyText)
                .param("html", bodyHtml)
                .param("language", language)
                .param("template", template)
                .param("now", SqlTime.now())
                .query(Long.class)
                .single();
    }

    /** Queue a mail outside a transaction, for jobs that have nothing else to save. */
    @Transactional
    public long queueOnItsOwn(String toAddress, String subject, String bodyText, String bodyHtml,
                              String language, String template) {
        return queue(toAddress, subject, bodyText, bodyHtml, language, template);
    }

    List<MailMessage> pending(int limit, int maxAttempts) {
        return db.sql("""
                        SELECT id, to_address, subject, body_text, body_html, language, template,
                               attempts, created_at, sent_at, last_error
                        FROM mail_outbox
                        WHERE sent_at IS NULL AND attempts < :maxAttempts
                        ORDER BY created_at
                        LIMIT :limit
                        """)
                .param("maxAttempts", maxAttempts)
                .param("limit", limit)
                .query((rs, rowNum) -> new MailMessage(
                        rs.getLong("id"),
                        rs.getString("to_address"),
                        rs.getString("subject"),
                        rs.getString("body_text"),
                        rs.getString("body_html"),
                        rs.getString("language"),
                        rs.getString("template"),
                        rs.getInt("attempts"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("sent_at") == null ? null : rs.getTimestamp("sent_at").toInstant(),
                        rs.getString("last_error")))
                .list();
    }

    @Transactional
    void markSent(long id) {
        db.sql("UPDATE mail_outbox SET sent_at = :now, attempts = attempts + 1, last_error = NULL WHERE id = :id")
                .param("now", SqlTime.now())
                .param("id", id)
                .update();
    }

    @Transactional
    void markFailed(long id, String error) {
        db.sql("UPDATE mail_outbox SET attempts = attempts + 1, last_error = :error WHERE id = :id")
                .param("error", error == null ? "unknown" : error.substring(0, Math.min(error.length(), 500)))
                .param("id", id)
                .update();
    }

    /** What the admin sees: mail that keeps failing, so a human can act on it. */
    public List<MailMessage> failed(int limit, int maxAttempts) {
        return db.sql("""
                        SELECT id, to_address, subject, body_text, body_html, language, template,
                               attempts, created_at, sent_at, last_error
                        FROM mail_outbox
                        WHERE sent_at IS NULL AND attempts >= :maxAttempts
                        ORDER BY created_at DESC
                        LIMIT :limit
                        """)
                .param("maxAttempts", maxAttempts)
                .param("limit", limit)
                .query((rs, rowNum) -> new MailMessage(
                        rs.getLong("id"), rs.getString("to_address"), rs.getString("subject"),
                        rs.getString("body_text"), rs.getString("body_html"), rs.getString("language"),
                        rs.getString("template"), rs.getInt("attempts"),
                        rs.getTimestamp("created_at").toInstant(), null, rs.getString("last_error")))
                .list();
    }
    /** Puts a failed mail back in the queue, so the admin can try again after fixing the cause. */
    @Transactional
    public void retry(long id) {
        int changed = db.sql("""
                        UPDATE mail_outbox SET attempts = 0, last_error = NULL
                        WHERE id = :id AND sent_at IS NULL
                        """)
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    /** Three numbers for the admin screen: waiting, stuck and sent. */
    public Counts counts(int maxAttempts) {
        return db.sql("""
                        SELECT count(*) FILTER (WHERE sent_at IS NULL AND attempts < :maxAttempts) AS waiting,
                               count(*) FILTER (WHERE sent_at IS NULL AND attempts >= :maxAttempts) AS stuck,
                               count(*) FILTER (WHERE sent_at IS NOT NULL) AS sent
                        FROM mail_outbox
                        """)
                .param("maxAttempts", maxAttempts)
                .query((rs, rowNum) -> new Counts(rs.getInt("waiting"), rs.getInt("stuck"), rs.getInt("sent")))
                .single();
    }

    /** How the outbox is doing. */
    public record Counts(int waiting, int stuck, int sent) {
    }
}
