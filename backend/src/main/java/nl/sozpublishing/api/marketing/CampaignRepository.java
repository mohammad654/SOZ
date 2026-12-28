package nl.sozpublishing.api.marketing;

import nl.sozpublishing.api.admin.AdminDtos;
import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** The campaigns: what was written, who it went to and when it left. */
@Repository
public class CampaignRepository {

    private final JdbcClient db;
    private final Json json;

    public CampaignRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public List<MarketingDtos.CampaignRow> rows(String status, List<String> languages) {
        return db.sql("""
                        SELECT public_id, subject::text AS subject, interest, status, sent_at,
                               sent_count, created_at
                        FROM campaigns
                        WHERE (CAST(:status AS text) IS NULL OR status = :status)
                        ORDER BY created_at DESC
                        LIMIT 200
                        """)
                .param("status", status)
                .query((ResultSet rs, int rowNum) -> new MarketingDtos.CampaignRow(
                        rs.getObject("public_id", UUID.class),
                        text(rs, "subject", languages),
                        rs.getString("interest"),
                        rs.getString("status"),
                        instant(rs, "sent_at"),
                        rs.getInt("sent_count"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public Optional<MarketingDtos.CampaignDetail> detail(long id, List<String> languages) {
        return db.sql("""
                        SELECT public_id, subject::text AS subject, body::text AS body, interest,
                               status,
                               sent_at, sent_count, created_at
                        FROM campaigns
                        WHERE id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new MarketingDtos.CampaignDetail(
                        rs.getObject("public_id", UUID.class),
                        text(rs, "subject", languages),
                        text(rs, "body", languages),
                        rs.getString("interest"),
                        rs.getString("status"),
                        instant(rs, "sent_at"),
                        rs.getInt("sent_count"),
                        rs.getTimestamp("created_at").toInstant(),
                        0))
                .optional();
    }

    /** What the sender needs: the words themselves, in every language. */
    public Optional<Content> content(long id) {
        return db.sql("""
                        SELECT subject::text AS subject, body::text AS body, interest, status
                        FROM campaigns
                        WHERE id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new Content(
                        json.readText(rs.getString("subject")),
                        json.readText(rs.getString("body")),
                        rs.getString("interest"),
                        rs.getString("status")))
                .optional();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public long insert(LocalizedText subject, LocalizedText body, String interest, Long createdBy) {
        return db.sql("""
                        INSERT INTO campaigns (subject, body, interest, status, created_by)
                        VALUES (CAST(:subject AS jsonb), CAST(:body AS jsonb), :interest, 'DRAFT', :createdBy)
                        RETURNING id
                        """)
                .param("subject", json.writeText(subject))
                .param("body", json.writeText(body))
                .param("interest", interest)
                .param("createdBy", createdBy)
                .query(Long.class)
                .single();
    }

    /** A campaign that has gone out is never rewritten; only a draft can change. */
    @Transactional(propagation = Propagation.MANDATORY)
    public int update(long id, LocalizedText subject, LocalizedText body, String interest) {
        return db.sql("""
                        UPDATE campaigns
                           SET subject = CAST(:subject AS jsonb),
                               body = CAST(:body AS jsonb),
                               interest = :interest
                         WHERE id = :id AND status = 'DRAFT'
                        """)
                .param("subject", json.writeText(subject))
                .param("body", json.writeText(body))
                .param("interest", interest)
                .param("id", id)
                .update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    /** A draft may be cleared away; a campaign that went out is kept. */
    public int deleteDraft(long id) {
        return db.sql("DELETE FROM campaigns WHERE id = :id AND status = 'DRAFT'")
                .param("id", id)
                .update();
    }

    public int markSent(long id, int count) {
        return db.sql("""
                        UPDATE campaigns
                           SET status = 'SENT', sent_at = now(), sent_count = :count
                         WHERE id = :id AND status = 'DRAFT'
                        """)
                .param("count", count)
                .param("id", id)
                .update();
    }

    private AdminDtos.TextInLanguages text(ResultSet rs, String column, List<String> languages)
            throws SQLException {
        return AdminDtos.TextInLanguages.of(json.readText(rs.getString(column)), languages);
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        java.sql.Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    /** The words of a campaign, as they go into a mail. */
    public record Content(LocalizedText subject, LocalizedText body, String interest, String status) {
    }
}
