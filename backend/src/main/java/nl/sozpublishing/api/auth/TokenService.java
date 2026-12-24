package nl.sozpublishing.api.auth;

import nl.sozpublishing.api.common.db.SqlTime;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

/**
 * One-use links: confirm an email, reset a password, confirm or stop a newsletter. The link holds
 * a random value; the database keeps only its SHA-256 hash, so a copy of the table cannot be used
 * to take over an account.
 */
@Service
public class TokenService {

    public static final String EMAIL_VERIFY = "EMAIL_VERIFY";
    public static final String PASSWORD_RESET = "PASSWORD_RESET";
    public static final String NEWSLETTER_CONFIRM = "NEWSLETTER_CONFIRM";
    public static final String NEWSLETTER_UNSUBSCRIBE = "NEWSLETTER_UNSUBSCRIBE";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcClient db;

    public TokenService(JdbcClient db) {
        this.db = db;
    }

    /** @return the value for the link. It is never stored and cannot be read back. */
    @Transactional
    public String create(Long userId, String email, String purpose, Duration validFor) {
        String raw = newValue();
        db.sql("""
                        INSERT INTO user_tokens (user_id, token_hash, purpose, email, expires_at)
                        VALUES (:userId, :hash, :purpose, :email, :expiresAt)
                        """)
                .param("userId", userId)
                .param("hash", hash(raw))
                .param("purpose", purpose)
                .param("email", email == null ? null : email.toLowerCase())
                .param("expiresAt", SqlTime.at(Instant.now().plus(validFor)))
                .update();
        return raw;
    }

    /** Checks a link and marks it used in the same step, so it can never be used twice. */
    @Transactional
    public TokenRow useOnce(String raw, String purpose) {
        if (raw == null || raw.isBlank()) {
            throw ApiException.badRequest(ErrorCodes.TOKEN_INVALID, "Invalid link");
        }
        Optional<TokenRow> row = db.sql("""
                        UPDATE user_tokens
                           SET used_at = now()
                         WHERE token_hash = :hash
                           AND purpose = :purpose
                           AND used_at IS NULL
                           AND expires_at > now()
                        RETURNING id, user_id, email, purpose
                        """)
                .param("hash", hash(raw))
                .param("purpose", purpose)
                .query((rs, rowNum) -> new TokenRow(
                        rs.getLong("id"),
                        rs.getObject("user_id", Long.class),
                        rs.getString("email"),
                        rs.getString("purpose")))
                .optional();
        return row.orElseThrow(() -> ApiException.badRequest(ErrorCodes.TOKEN_INVALID, "Invalid or expired link"));
    }

    /** Every open link of one purpose stops working, for example after a password change. */
    @Transactional
    public void invalidateAll(long userId, String purpose) {
        db.sql("UPDATE user_tokens SET used_at = now() WHERE user_id = :userId AND purpose = :purpose AND used_at IS NULL")
                .param("userId", userId)
                .param("purpose", purpose)
                .update();
    }

    @Transactional
    public int removeExpired(Duration keepFor) {
        return db.sql("DELETE FROM user_tokens WHERE expires_at < :before")
                .param("before", SqlTime.at(Instant.now().minus(keepFor)))
                .update();
    }

    private String newValue() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 is missing", e);
        }
    }

    /** What a used link points at. */
    public record TokenRow(long id, Long userId, String email, String purpose) {
    }
}
