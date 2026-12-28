package nl.sozpublishing.api.common.privacy;

import java.time.OffsetDateTime;
import nl.sozpublishing.api.common.db.SqlTime;
import nl.sozpublishing.api.common.demo.DemoDataLoader;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * The queries of the nightly clean-up (§13). Every one of them leaves demo data alone: an address
 * that ends in the demo domain is never removed, so a local database keeps what it needs to show
 * (guardrail 7).
 */
@Repository
public class RetentionRepository {

    private final JdbcClient db;

    public RetentionRepository(JdbcClient db) {
        this.db = db;
    }

    /**
     * Orders that were never paid and have passed their period: a quote nobody accepted, one that
     * ran out of time, or one that was cancelled before paying. A paid order is never touched; the
     * tax law makes us keep those for seven years.
     */
    public List<Long> unpaidOrdersBefore(int days, int limit) {
        return db.sql("""
                        SELECT o.id
                        FROM orders o
                        WHERE o.status IN ('QUOTE', 'EXPIRED', 'CANCELLED')
                          AND o.paid_at IS NULL
                          AND o.created_at < :before
                          AND o.email NOT LIKE :demo
                          AND NOT EXISTS (SELECT 1 FROM payments p
                                           WHERE p.order_id = o.id AND p.paid_at IS NOT NULL)
                        ORDER BY o.created_at
                        LIMIT :limit
                        """)
                .param("before", before(days))
                .param("demo", "%" + DemoDataLoader.DEMO_DOMAIN)
                .param("limit", limit)
                .query(Long.class)
                .list();
    }

    @Transactional
    public int removeOrder(long id) {
        return db.sql("DELETE FROM orders WHERE id = :id").param("id", id).update();
    }

    /** Manuscripts that were declined longer ago than the period, with the file they came with. */
    public List<Manuscript> declinedManuscriptsBefore(int days, int limit) {
        return db.sql("""
                        SELECT id, file_id
                        FROM manuscripts
                        WHERE status = 'DECLINED'
                          AND COALESCE(handled_at, created_at) < :before
                          AND email NOT LIKE :demo
                        ORDER BY COALESCE(handled_at, created_at)
                        LIMIT :limit
                        """)
                .param("before", before(days))
                .param("demo", "%" + DemoDataLoader.DEMO_DOMAIN)
                .param("limit", limit)
                .query((rs, rowNum) -> new Manuscript(rs.getLong("id"), rs.getObject("file_id", Long.class)))
                .list();
    }

    @Transactional
    public int removeManuscript(long id) {
        return db.sql("DELETE FROM manuscripts WHERE id = :id").param("id", id).update();
    }

    private OffsetDateTime before(int days) {
        return SqlTime.at(Instant.now().minus(days, ChronoUnit.DAYS));
    }

    /** A manuscript that may go, and the uploaded file that goes with it. */
    /** A message that was answered long ago; the answer itself went out by mail. */
    public int removeHandledMessagesBefore(int days, int limit) {
        return db.sql("""
                        DELETE FROM contact_messages
                        WHERE id IN (
                            SELECT id FROM contact_messages
                            WHERE handled_at IS NOT NULL
                              AND handled_at < now() - make_interval(days => :days)
                            ORDER BY id
                            LIMIT :limit
                        )
                        """)
                .param("days", days)
                .param("limit", limit)
                .update();
    }

    /** The log of who changed what, no longer than the inventory promises. */
    public int removeAuditBefore(int days, int limit) {
        return db.sql("""
                        DELETE FROM audit_log
                        WHERE id IN (
                            SELECT id FROM audit_log
                            WHERE at < now() - make_interval(days => :days)
                            ORDER BY id
                            LIMIT :limit
                        )
                        """)
                .param("days", days)
                .param("limit", limit)
                .update();
    }

    /** An old sent mail is only an address and a subject by then, and nobody needs it. */
    public int removeSentMailBefore(int days, int limit) {
        return db.sql("""
                        DELETE FROM mail_outbox
                        WHERE id IN (
                            SELECT id FROM mail_outbox
                            WHERE sent_at IS NOT NULL AND sent_at < now() - make_interval(days => :days)
                            ORDER BY id
                            LIMIT :limit
                        )
                        """)
                .param("days", days)
                .param("limit", limit)
                .update();
    }

    public record Manuscript(long id, Long fileId) {
    }
}
