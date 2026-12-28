package nl.sozpublishing.api.auth;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/** All SQL about accounts. Email is matched without regard to case. */
@Repository
public class UserRepository {

    private static final String COLUMNS = """
            id, public_id, email, password_hash, role, enabled, email_verified_at, locale, first_name, last_name,
            phone, address_line1, address_line2, postal_code, city, country, marketing_consent_at,
            anonymised_at, created_at
            """;

    private final JdbcClient db;

    public UserRepository(JdbcClient db) {
        this.db = db;
    }

    public Optional<User> findByEmail(String email) {
        if (email == null || email.isBlank()) {
            return Optional.empty();
        }
        return db.sql("SELECT " + COLUMNS + " FROM users WHERE lower(email) = :email")
                .param("email", email.trim().toLowerCase(Locale.ROOT))
                .query(this::map)
                .optional();
    }

    public Optional<User> findById(long id) {
        return db.sql("SELECT " + COLUMNS + " FROM users WHERE id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    public boolean emailExists(String email) {
        Boolean exists = db.sql("SELECT EXISTS (SELECT 1 FROM users WHERE lower(email) = :email)")
                .param("email", email.trim().toLowerCase(Locale.ROOT))
                .query(Boolean.class)
                .single();
        return Boolean.TRUE.equals(exists);
    }

    public long create(String email, String passwordHash, String role, String locale,
                       String firstName, String lastName) {
        return db.sql("""
                        INSERT INTO users (email, password_hash, role, locale, first_name, last_name)
                        VALUES (:email, :hash, :role, :locale, :firstName, :lastName)
                        RETURNING id
                        """)
                .param("email", email.trim().toLowerCase(Locale.ROOT))
                .param("hash", passwordHash)
                .param("role", role)
                .param("locale", locale)
                .param("firstName", firstName)
                .param("lastName", lastName)
                .query(Long.class)
                .single();
    }

    public void markVerified(long userId) {
        db.sql("UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = :id")
                .param("id", userId)
                .update();
    }

    public void updatePassword(long userId, String passwordHash) {
        db.sql("UPDATE users SET password_hash = :hash, updated_at = now() WHERE id = :id")
                .param("hash", passwordHash)
                .param("id", userId)
                .update();
    }

    public void updateLastSignIn(long userId) {
        db.sql("UPDATE users SET last_sign_in_at = now() WHERE id = :id")
                .param("id", userId)
                .update();
    }

    public void updateLocale(long userId, String locale) {
        db.sql("UPDATE users SET locale = :locale, updated_at = now() WHERE id = :id")
                .param("locale", locale)
                .param("id", userId)
                .update();
    }

    /** Used by the owner screens; the last active owner can never be blocked or downgraded. */
    public int countActiveOwners() {
        Integer count = db.sql("SELECT count(*) FROM users WHERE role = 'OWNER' AND enabled")
                .query(Integer.class)
                .single();
        return count == null ? 0 : count;
    }

    public boolean anyOwnerExists() {
        Boolean exists = db.sql("SELECT EXISTS (SELECT 1 FROM users WHERE role = 'OWNER')")
                .query(Boolean.class)
                .single();
        return Boolean.TRUE.equals(exists);
    }

    public List<User> search(String query, String role, int limit, int offset) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM users
                         WHERE (CAST(:query AS text) IS NULL OR lower(email) LIKE :like
                                OR lower(coalesce(first_name, '') || ' ' || coalesce(last_name, '')) LIKE :like)
                           AND (CAST(:role AS text) IS NULL OR role = :role)
                         ORDER BY created_at DESC
                         LIMIT :limit OFFSET :offset
                        """)
                .param("query", query)
                .param("like", query == null ? null : "%" + query.toLowerCase(Locale.ROOT) + "%")
                .param("role", role)
                .param("limit", limit)
                .param("offset", offset)
                .query(this::map)
                .list();
    }

    public long countSearch(String query, String role) {
        Long count = db.sql("""
                        SELECT count(*) FROM users
                        WHERE (CAST(:query AS text) IS NULL OR lower(email) LIKE :like
                               OR lower(coalesce(first_name, '') || ' ' || coalesce(last_name, '')) LIKE :like)
                          AND (CAST(:role AS text) IS NULL OR role = :role)
                        """)
                .param("query", query)
                .param("like", query == null ? null : "%" + query.toLowerCase(Locale.ROOT) + "%")
                .param("role", role)
                .query(Long.class)
                .single();
        return count == null ? 0 : count;
    }

    public void setRole(long userId, String role) {
        db.sql("UPDATE users SET role = :role, updated_at = now() WHERE id = :id")
                .param("role", role)
                .param("id", userId)
                .update();
    }

    public void setEnabled(long userId, boolean enabled) {
        db.sql("UPDATE users SET enabled = :enabled, updated_at = now() WHERE id = :id")
                .param("enabled", enabled)
                .param("id", userId)
                .update();
    }

    private User map(ResultSet rs, int rowNum) throws SQLException {
        return new User(
                rs.getLong("id"),
                rs.getObject("public_id", UUID.class),
                rs.getString("email"),
                rs.getString("password_hash"),
                rs.getString("role"),
                rs.getBoolean("enabled"),
                instant(rs, "email_verified_at"),
                rs.getString("locale"),
                rs.getString("first_name"),
                rs.getString("last_name"),
                rs.getString("phone"),
                rs.getString("address_line1"),
                rs.getString("address_line2"),
                rs.getString("postal_code"),
                rs.getString("city"),
                rs.getString("country"),
                instant(rs, "marketing_consent_at"),
                instant(rs, "anonymised_at"),
                instant(rs, "created_at"));
    }

    static Instant instant(ResultSet rs, String column) throws SQLException {
        return rs.getTimestamp(column) == null ? null : rs.getTimestamp(column).toInstant();
    }
}
