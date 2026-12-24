package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;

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

    /**
     * The agreements of many books in one query, for a screen that would otherwise ask per book.
     * A book without an agreement is simply missing from the map.
     */
    public Map<Long, List<Agreement>> agreementsForBooks(Collection<Long> bookIds) {
        Map<Long, List<Agreement>> perBook = new LinkedHashMap<>();
        if (bookIds.isEmpty()) {
            return perBook;
        }
        db.sql("SELECT " + AGREEMENT_COLUMNS
                        + " FROM agreements WHERE book_id = ANY (:books) ORDER BY book_id, starts_on")
                .param("books", bookIds.toArray(Long[]::new))
                .query(this::toAgreement)
                .list()
                .forEach(agreement -> perBook
                        .computeIfAbsent(agreement.bookId(), ignored -> new java.util.ArrayList<>())
                        .add(agreement));
        return perBook;
    }

    /** Sales of many books, by day, so any period of any agreement can be summed without a query. */
    public Map<Long, NavigableMap<LocalDate, SalesTotals>> salesByBookAndDay(Collection<Long> bookIds,
                                                                            LocalDate upTo) {
        Map<Long, NavigableMap<LocalDate, SalesTotals>> perBook = new LinkedHashMap<>();
        if (bookIds.isEmpty()) {
            return perBook;
        }
        db.sql("""
                        SELECT book_id,
                               sold_on,
                               COALESCE(SUM(quantity), 0)     AS copies,
                               COALESCE(SUM(gross_amount), 0) AS gross,
                               COALESCE(SUM(vat_amount), 0)   AS vat,
                               COALESCE(SUM(net_amount), 0)   AS net
                        FROM sales
                        WHERE book_id = ANY (:books) AND sold_on <= :upTo
                        GROUP BY book_id, sold_on
                        """)
                .param("books", bookIds.toArray(Long[]::new))
                .param("upTo", upTo)
                .query((ResultSet rs, int rowNum) -> Map.entry(
                        Map.entry(rs.getLong("book_id"), rs.getDate("sold_on").toLocalDate()),
                        toTotals(rs, rowNum)))
                .list()
                .forEach(row -> perBook
                        .computeIfAbsent(row.getKey().getKey(), ignored -> new TreeMap<>())
                        .merge(row.getKey().getValue(), row.getValue(), SalesTotals::plus));
        return perBook;
    }

    /** Costs of many books, by day, for the same reason as the sales above. */
    public Map<Long, NavigableMap<LocalDate, BigDecimal>> costsByBookAndDay(Collection<Long> bookIds,
                                                                           LocalDate upTo) {
        Map<Long, NavigableMap<LocalDate, BigDecimal>> perBook = new LinkedHashMap<>();
        if (bookIds.isEmpty()) {
            return perBook;
        }
        db.sql("""
                        SELECT book_id, incurred_on, COALESCE(SUM(amount), 0) AS total
                        FROM costs
                        WHERE book_id = ANY (:books) AND incurred_on <= :upTo
                        GROUP BY book_id, incurred_on
                        """)
                .param("books", bookIds.toArray(Long[]::new))
                .param("upTo", upTo)
                .query((ResultSet rs, int rowNum) -> Map.entry(
                        Map.entry(rs.getLong("book_id"), rs.getDate("incurred_on").toLocalDate()),
                        Money.cents(rs.getBigDecimal("total"))))
                .list()
                .forEach(row -> perBook
                        .computeIfAbsent(row.getKey().getKey(), ignored -> new TreeMap<>())
                        .merge(row.getKey().getValue(), row.getValue(), BigDecimal::add));
        return perBook;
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

    /** Everything paid out up to a day, per writer and per book, for a screen with many writers. */
    public Map<Long, Map<Long, BigDecimal>> paidOutPerAuthorAndBook(LocalDate upTo) {
        Map<Long, Map<Long, BigDecimal>> perAuthor = new LinkedHashMap<>();
        db.sql("""
                        SELECT author_id, book_id, COALESCE(SUM(amount), 0) AS total
                        FROM royalty_payouts
                        WHERE paid_on <= :upto AND book_id IS NOT NULL
                        GROUP BY author_id, book_id
                        """)
                .param("upto", upTo)
                .query((ResultSet rs, int rowNum) -> Map.entry(
                        Map.entry(rs.getLong("author_id"), rs.getLong("book_id")),
                        Money.cents(rs.getBigDecimal("total"))))
                .list()
                .forEach(row -> perAuthor
                        .computeIfAbsent(row.getKey().getKey(), ignored -> new LinkedHashMap<>())
                        .put(row.getKey().getValue(), row.getValue()));
        return perAuthor;
    }

    /** Everything paid out up to a day, per writer, over all their books. */
    public Map<Long, BigDecimal> paidOutPerAuthor(LocalDate upTo) {
        Map<Long, BigDecimal> perAuthor = new LinkedHashMap<>();
        db.sql("""
                        SELECT author_id, COALESCE(SUM(amount), 0) AS total
                        FROM royalty_payouts
                        WHERE paid_on <= :upto
                        GROUP BY author_id
                        """)
                .param("upto", upTo)
                .query((ResultSet rs, int rowNum) ->
                        Map.entry(rs.getLong("author_id"), Money.cents(rs.getBigDecimal("total"))))
                .list()
                .forEach(row -> perAuthor.put(row.getKey(), row.getValue()));
        return perAuthor;
    }

    /** Every agreement that had started by a day, for a screen that covers all writers at once. */
    public List<Agreement> agreementsStartedBy(LocalDate upTo) {
        return db.sql("SELECT " + AGREEMENT_COLUMNS
                        + " FROM agreements WHERE starts_on <= :upto ORDER BY author_id, book_id, starts_on")
                .param("upto", upTo)
                .query(this::toAgreement)
                .list();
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
