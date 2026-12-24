package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The reading side of the royalty rules: agreements, the sales ledger, costs and payouts. It
 * answers with amounts only; who may see which amount is decided by the service that asks (D-07).
 */
@Repository
public class RoyaltyRepository {

    private static final String AGREEMENT_COLUMNS = """
            id, author_id, book_id, model, share, amount_per_copy, advance, starts_on, ends_on, note
            """;

    private final JdbcClient db;

    public RoyaltyRepository(JdbcClient db) {
        this.db = db;
    }

    // ---------------------------------------------------------------- agreements

    public List<Agreement> agreementsForBook(long bookId) {
        return db.sql("SELECT " + AGREEMENT_COLUMNS
                        + " FROM agreements WHERE book_id = :book ORDER BY starts_on")
                .param("book", bookId)
                .query(this::toAgreement)
                .list();
    }

    // ---------------------------------------------------------------- the ledger

    /** Everything sold for one book between two days, both days included. */
    public SalesTotals sales(long bookId, LocalDate from, LocalDate to) {
        return db.sql("""
                        SELECT COALESCE(SUM(quantity), 0)     AS copies,
                               COALESCE(SUM(gross_amount), 0) AS gross,
                               COALESCE(SUM(vat_amount), 0)   AS vat,
                               COALESCE(SUM(net_amount), 0)   AS net
                        FROM sales
                        WHERE book_id = :book AND sold_on BETWEEN :from AND :to
                        """)
                .param("book", bookId)
                .param("from", from)
                .param("to", to)
                .query(this::toTotals)
                .single();
    }

    /** The same, grouped by calendar month, so a month row can be shown and a month royalty found. */
    public Map<YearMonth, SalesTotals> salesByMonth(long bookId, LocalDate from, LocalDate to) {
        Map<YearMonth, SalesTotals> months = new LinkedHashMap<>();
        db.sql("""
                        SELECT date_trunc('month', sold_on)::date AS month_start,
                               COALESCE(SUM(quantity), 0)         AS copies,
                               COALESCE(SUM(gross_amount), 0)     AS gross,
                               COALESCE(SUM(vat_amount), 0)       AS vat,
                               COALESCE(SUM(net_amount), 0)       AS net
                        FROM sales
                        WHERE book_id = :book AND sold_on BETWEEN :from AND :to
                        GROUP BY month_start
                        ORDER BY month_start
                        """)
                .param("book", bookId)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> Map.entry(
                        YearMonth.from(rs.getDate("month_start").toLocalDate()), toTotals(rs, rowNum)))
                .list()
                .forEach(entry -> months.put(entry.getKey(), entry.getValue()));
        return months;
    }

    /** Costs booked on a book between two days. Shipping income and costs stay outside royalties. */
    public BigDecimal costs(long bookId, LocalDate from, LocalDate to) {
        return Money.cents(db.sql("""
                        SELECT COALESCE(SUM(amount), 0) AS total
                        FROM costs
                        WHERE book_id = :book AND incurred_on BETWEEN :from AND :to
                        """)
                .param("book", bookId)
                .param("from", from)
                .param("to", to)
                .query(BigDecimal.class)
                .single());
    }

    // ---------------------------------------------------------------- payouts

    public BigDecimal paidOut(long authorId, long bookId, LocalDate upTo) {
        return Money.cents(db.sql("""
                        SELECT COALESCE(SUM(amount), 0) AS total
                        FROM royalty_payouts
                        WHERE author_id = :author AND book_id = :book AND paid_on <= :upto
                        """)
                .param("author", authorId)
                .param("book", bookId)
                .param("upto", upTo)
                .query(BigDecimal.class)
                .single());
    }

    public BigDecimal paidOutToAuthor(long authorId, LocalDate upTo) {
        return Money.cents(db.sql("""
                        SELECT COALESCE(SUM(amount), 0) AS total
                        FROM royalty_payouts
                        WHERE author_id = :author AND paid_on <= :upto
                        """)
                .param("author", authorId)
                .param("upto", upTo)
                .query(BigDecimal.class)
                .single());
    }

    // ---------------------------------------------------------------- mapping

    private Agreement toAgreement(ResultSet rs, int rowNum) throws SQLException {
        return new Agreement(
                rs.getLong("id"),
                rs.getLong("author_id"),
                rs.getLong("book_id"),
                rs.getString("model"),
                rs.getBigDecimal("share"),
                rs.getBigDecimal("amount_per_copy"),
                rs.getBigDecimal("advance"),
                rs.getDate("starts_on").toLocalDate(),
                rs.getDate("ends_on") == null ? null : rs.getDate("ends_on").toLocalDate(),
                rs.getString("note"));
    }

    private SalesTotals toTotals(ResultSet rs, int rowNum) throws SQLException {
        return new SalesTotals(
                rs.getInt("copies"),
                rs.getBigDecimal("gross"),
                rs.getBigDecimal("vat"),
                rs.getBigDecimal("net"));
    }
}
