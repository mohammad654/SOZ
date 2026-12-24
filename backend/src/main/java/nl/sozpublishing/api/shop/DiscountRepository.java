package nl.sozpublishing.api.shop;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

/** Discount codes. A code that is not valid today simply does not come back from the database. */
@Repository
public class DiscountRepository {

    private final JdbcClient db;

    public DiscountRepository(JdbcClient db) {
        this.db = db;
    }

    public Optional<Discount> findUsable(String code, LocalDate today) {
        if (code == null || code.isBlank()) {
            return Optional.empty();
        }
        return db.sql("""
                        SELECT id, code, percentage
                        FROM discount_codes
                        WHERE lower(code) = lower(:code)
                          AND active
                          AND (starts_on IS NULL OR starts_on <= :today)
                          AND (ends_on IS NULL OR ends_on >= :today)
                          AND (max_uses IS NULL OR used_count < max_uses)
                        """)
                .param("code", code.trim())
                .param("today", today)
                .query(Discount.class)
                .optional();
    }

    /** Counted when the order is placed, not when the quote is made. */
    public void countUse(String code) {
        db.sql("""
                UPDATE discount_codes SET used_count = used_count + 1
                WHERE lower(code) = lower(:code)
                  AND (max_uses IS NULL OR used_count < max_uses)
                """)
                .param("code", code)
                .update();
    }

    public record Discount(long id, String code, BigDecimal percentage) {
    }
}
