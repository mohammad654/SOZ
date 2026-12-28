package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.finance.FinanceDtos.AgreementRow;
import nl.sozpublishing.api.finance.FinanceDtos.CostRow;
import nl.sozpublishing.api.finance.FinanceDtos.PayoutRow;
import nl.sozpublishing.api.finance.FinanceDtos.SaleRow;
import nl.sozpublishing.api.finance.FinanceRequests.CostForm;
import nl.sozpublishing.api.finance.FinanceRequests.ManualSaleForm;
import nl.sozpublishing.api.finance.FinanceRequests.PayoutForm;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Everything the finance screens read and write. It sums and lists; it never decides a royalty,
 * because that belongs to {@link RoyaltyCalculator} alone (§13, phase 11).
 */
@Repository
public class FinanceRepository {

    private final JdbcClient db;
    private final Json json;

    public FinanceRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- books and names

    /** Every book with its title in the asked language, for the lists and the selects. */
    public Map<Long, String> bookTitles(String language) {
        Map<Long, String> titles = new LinkedHashMap<>();
        db.sql("SELECT id, title FROM books ORDER BY id")
                .query((ResultSet rs, int rowNum) ->
                        Map.entry(rs.getLong("id"), json.readText(rs.getString("title")).in(language)))
                .list()
                .forEach(entry -> titles.put(entry.getKey(), entry.getValue()));
        return titles;
    }

    /** The random id of every book, so a row can name its book without its number. */
    public Map<Long, UUID> bookPublicIds() {
        Map<Long, UUID> ids = new LinkedHashMap<>();
        db.sql("SELECT id, public_id FROM books ORDER BY id")
                .query((ResultSet rs, int rowNum) ->
                        Map.entry(rs.getLong("id"), rs.getObject("public_id", UUID.class)))
                .list()
                .forEach(entry -> ids.put(entry.getKey(), entry.getValue()));
        return ids;
    }

    public String bookSlug(long bookId) {
        return db.sql("SELECT slug FROM books WHERE id = :id")
                .param("id", bookId)
                .query(String.class)
                .optional()
                .orElse(null);
    }

    public Integer bookStock(long bookId) {
        return db.sql("SELECT stock FROM books WHERE id = :id")
                .param("id", bookId)
                .query(Integer.class)
                .optional()
                .orElse(null);
    }

    // ---------------------------------------------------------------- sales

    /** Everything sold in a period, over all books. */
    public SalesTotals salesTotals(LocalDate from, LocalDate to) {
        return db.sql("""
                        SELECT COALESCE(SUM(quantity), 0)     AS copies,
                               COALESCE(SUM(gross_amount), 0) AS gross,
                               COALESCE(SUM(vat_amount), 0)   AS vat,
                               COALESCE(SUM(net_amount), 0)   AS net
                        FROM sales
                        WHERE sold_on BETWEEN :from AND :to
                        """)
                .param("from", from)
                .param("to", to)
                .query(this::toTotals)
                .single();
    }

    public Map<Long, SalesTotals> salesPerBook(LocalDate from, LocalDate to) {
        Map<Long, SalesTotals> perBook = new LinkedHashMap<>();
        db.sql("""
                        SELECT book_id,
                               COALESCE(SUM(quantity), 0)     AS copies,
                               COALESCE(SUM(gross_amount), 0) AS gross,
                               COALESCE(SUM(vat_amount), 0)   AS vat,
                               COALESCE(SUM(net_amount), 0)   AS net
                        FROM sales
                        WHERE sold_on BETWEEN :from AND :to
                        GROUP BY book_id
                        """)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) ->
                        Map.entry(rs.getLong("book_id"), toTotals(rs, rowNum)))
                .list()
                .forEach(entry -> perBook.put(entry.getKey(), entry.getValue()));
        return perBook;
    }

    public Map<YearMonth, SalesTotals> salesPerMonth(LocalDate from, LocalDate to) {
        Map<YearMonth, SalesTotals> months = new LinkedHashMap<>();
        db.sql("""
                        SELECT date_trunc('month', sold_on)::date AS month_start,
                               COALESCE(SUM(quantity), 0)         AS copies,
                               COALESCE(SUM(gross_amount), 0)     AS gross,
                               COALESCE(SUM(vat_amount), 0)       AS vat,
                               COALESCE(SUM(net_amount), 0)       AS net
                        FROM sales
                        WHERE sold_on BETWEEN :from AND :to
                        GROUP BY month_start
                        ORDER BY month_start
                        """)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> Map.entry(
                        YearMonth.from(rs.getDate("month_start").toLocalDate()), toTotals(rs, rowNum)))
                .list()
                .forEach(entry -> months.put(entry.getKey(), entry.getValue()));
        return months;
    }

    public List<SaleRow> saleRows(Long bookId, LocalDate from, LocalDate to, String language) {
        Map<Long, String> titles = bookTitles(language);
        return db.sql("""
                        SELECT s.public_id, s.book_id, b.public_id AS book_public_id, s.channel,
                               o.public_id AS order_public_id, o.number AS order_number,
                               s.sold_on, s.quantity, s.gross_amount, s.vat_amount, s.net_amount,
                               s.correction, s.note
                        FROM sales s
                        JOIN books b ON b.id = s.book_id
                        LEFT JOIN orders o ON o.id = s.order_id
                        WHERE (CAST(:book AS bigint) IS NULL OR s.book_id = :book)
                          AND s.sold_on BETWEEN :from AND :to
                        ORDER BY s.sold_on DESC, s.id DESC
                        """)
                .param("book", bookId)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> new SaleRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("book_public_id", UUID.class),
                        titles.getOrDefault(rs.getLong("book_id"), ""),
                        rs.getString("channel"),
                        rs.getObject("order_public_id", UUID.class),
                        rs.getString("order_number"),
                        rs.getDate("sold_on").toLocalDate(),
                        rs.getInt("quantity"),
                        rs.getBigDecimal("gross_amount"),
                        rs.getBigDecimal("vat_amount"),
                        rs.getBigDecimal("net_amount"),
                        rs.getBoolean("correction"),
                        rs.getString("note")))
                .list();
    }

    /** A sale the owner entered by hand. The amounts are worked out before they arrive here. */
    public void insertSale(ManualSaleForm form, long bookId, BigDecimal gross, BigDecimal vat,
                           BigDecimal net, Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("book", bookId);
        params.put("channel", form.channel());
        params.put("sold", form.soldOn());
        params.put("quantity", form.quantity());
        params.put("gross", gross);
        params.put("vat", vat);
        params.put("net", net);
        params.put("correction", form.correction());
        params.put("note", form.note());
        params.put("user", userId);
        db.sql("""
                        INSERT INTO sales (book_id, channel, sold_on, quantity, gross_amount,
                                           vat_amount, net_amount, correction, note, created_by)
                        VALUES (:book, :channel, :sold, :quantity, :gross, :vat, :net, :correction,
                                :note, :user)
                        """)
                .params(params)
                .update();
    }

    // ---------------------------------------------------------------- costs

    public BigDecimal costsTotal(LocalDate from, LocalDate to) {
        return Money.cents(db.sql("""
                        SELECT COALESCE(SUM(amount), 0) AS total
                        FROM costs WHERE incurred_on BETWEEN :from AND :to
                        """)
                .param("from", from)
                .param("to", to)
                .query(BigDecimal.class)
                .single());
    }

    public Map<Long, BigDecimal> costsPerBook(LocalDate from, LocalDate to) {
        Map<Long, BigDecimal> perBook = new LinkedHashMap<>();
        db.sql("""
                        SELECT book_id, COALESCE(SUM(amount), 0) AS total
                        FROM costs
                        WHERE book_id IS NOT NULL AND incurred_on BETWEEN :from AND :to
                        GROUP BY book_id
                        """)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) ->
                        Map.entry(rs.getLong("book_id"), Money.cents(rs.getBigDecimal("total"))))
                .list()
                .forEach(entry -> perBook.put(entry.getKey(), entry.getValue()));
        return perBook;
    }

    public Map<YearMonth, BigDecimal> costsPerMonth(LocalDate from, LocalDate to) {
        Map<YearMonth, BigDecimal> months = new LinkedHashMap<>();
        db.sql("""
                        SELECT date_trunc('month', incurred_on)::date AS month_start,
                               COALESCE(SUM(amount), 0)               AS total
                        FROM costs
                        WHERE incurred_on BETWEEN :from AND :to
                        GROUP BY month_start
                        ORDER BY month_start
                        """)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> Map.entry(
                        YearMonth.from(rs.getDate("month_start").toLocalDate()),
                        Money.cents(rs.getBigDecimal("total"))))
                .list()
                .forEach(entry -> months.put(entry.getKey(), entry.getValue()));
        return months;
    }

    public List<CostRow> costRows(Long bookId, Long projectId, LocalDate from, LocalDate to,
                                  String language) {
        Map<Long, String> titles = bookTitles(language);
        return db.sql("""
                        SELECT c.public_id, c.book_id, b.public_id AS book_public_id,
                               p.public_id AS project_public_id, p.title AS project_title,
                               c.description, c.category, c.amount, c.vat_amount, c.supplier,
                               c.incurred_on
                        FROM costs c
                        LEFT JOIN books b ON b.id = c.book_id
                        LEFT JOIN projects p ON p.id = c.project_id
                        WHERE (CAST(:book AS bigint) IS NULL OR c.book_id = :book)
                          AND (CAST(:project AS bigint) IS NULL OR c.project_id = :project)
                          AND c.incurred_on BETWEEN :from AND :to
                        ORDER BY c.incurred_on DESC, c.id DESC
                        """)
                .param("book", bookId)
                .param("project", projectId)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> new CostRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("book_public_id", UUID.class),
                        titles.get(rs.getObject("book_id", Long.class)),
                        rs.getObject("project_public_id", UUID.class),
                        rs.getString("project_title"),
                        rs.getString("description"),
                        rs.getString("category"),
                        rs.getBigDecimal("amount"),
                        rs.getBigDecimal("vat_amount"),
                        rs.getString("supplier"),
                        rs.getDate("incurred_on").toLocalDate()))
                .list();
    }

    /** What a cost hangs on, looked up once from the random ids the form carries. */
    public record CostRefs(Long bookId, Long projectId) {
    }

    public void insertCost(CostForm form, CostRefs refs, Long userId) {
        db.sql("""
                        INSERT INTO costs (book_id, project_id, description, category, amount,
                                           vat_amount, supplier, incurred_on, created_by)
                        VALUES (:book, :project, :description, :category, :amount, :vat, :supplier,
                                :incurred, :user)
                        """)
                .params(costParams(form, refs, userId))
                .update();
    }

    public int updateCost(long id, CostForm form, CostRefs refs) {
        Map<String, Object> params = costParams(form, refs, null);
        params.remove("user");
        params.put("id", id);
        return db.sql("""
                        UPDATE costs
                        SET book_id = :book, project_id = :project, description = :description,
                            category = :category, amount = :amount, vat_amount = :vat,
                            supplier = :supplier, incurred_on = :incurred
                        WHERE id = :id
                        """)
                .params(params)
                .update();
    }

    private Map<String, Object> costParams(CostForm form, CostRefs refs, Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("book", refs.bookId());
        params.put("project", refs.projectId());
        params.put("description", form.description());
        params.put("category", form.category());
        params.put("amount", form.amount());
        params.put("vat", form.vatAmount() == null ? Money.ZERO : form.vatAmount());
        params.put("supplier", form.supplier());
        params.put("incurred", form.incurredOn());
        params.put("user", userId);
        return params;
    }

    // ---------------------------------------------------------------- agreements

    public List<AgreementRow> agreementRows(Long authorId, Long bookId, String language) {
        Map<Long, String> titles = bookTitles(language);
        return db.sql("""
                        SELECT ag.public_id, a.public_id AS author_public_id,
                               a.name AS author_name, ag.book_id, b.public_id AS book_public_id,
                               ag.model, ag.share, ag.amount_per_copy, ag.advance, ag.starts_on,
                               ag.ends_on, ag.note
                        FROM agreements ag
                        JOIN authors a ON a.id = ag.author_id
                        JOIN books b ON b.id = ag.book_id
                        WHERE (CAST(:author AS bigint) IS NULL OR ag.author_id = :author)
                          AND (CAST(:book AS bigint) IS NULL OR ag.book_id = :book)
                        ORDER BY ag.starts_on DESC, ag.id DESC
                        """)
                .param("author", authorId)
                .param("book", bookId)
                .query((ResultSet rs, int rowNum) -> new AgreementRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("author_public_id", UUID.class),
                        rs.getString("author_name"),
                        rs.getObject("book_public_id", UUID.class),
                        titles.getOrDefault(rs.getLong("book_id"), ""),
                        rs.getString("model"),
                        rs.getBigDecimal("share"),
                        rs.getBigDecimal("amount_per_copy"),
                        rs.getBigDecimal("advance"),
                        rs.getDate("starts_on").toLocalDate(),
                        rs.getDate("ends_on") == null ? null : rs.getDate("ends_on").toLocalDate(),
                        rs.getString("note")))
                .list();
    }

    public long insertAgreement(FinanceRequests.AgreementForm form, long authorId, long bookId,
                                Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("author", authorId);
        params.put("book", bookId);
        params.put("model", form.model());
        params.put("share", form.share());
        params.put("amount", form.amountPerCopy());
        params.put("advance", form.advance());
        params.put("starts", form.startsOn());
        params.put("ends", form.endsOn());
        params.put("note", form.note());
        params.put("user", userId);
        return db.sql("""
                        INSERT INTO agreements (author_id, book_id, model, share, amount_per_copy,
                                                advance, starts_on, ends_on, note, created_by)
                        VALUES (:author, :book, :model, :share, :amount, :advance, :starts, :ends,
                                :note, :user)
                        RETURNING id
                        """)
                .params(params)
                .query(Long.class)
                .single();
    }

    /** Closing an agreement is the only change allowed to one: the terms themselves stay as agreed. */
    public int endAgreement(long id, LocalDate endsOn) {
        return db.sql("""
                        UPDATE agreements SET ends_on = :ends
                        WHERE id = :id AND (ends_on IS NULL OR ends_on <> :ends) AND starts_on <= :ends
                        """)
                .param("id", id)
                .param("ends", endsOn)
                .update();
    }

    // ---------------------------------------------------------------- payouts

    public List<PayoutRow> payoutRows(Long authorId, LocalDate from, LocalDate to, String language) {
        Map<Long, String> titles = bookTitles(language);
        return db.sql("""
                        SELECT p.public_id, a.public_id AS author_public_id,
                               a.name AS author_name, p.book_id, b.public_id AS book_public_id,
                               p.amount, p.paid_on, p.method, p.reference, p.note
                        FROM royalty_payouts p
                        JOIN authors a ON a.id = p.author_id
                        LEFT JOIN books b ON b.id = p.book_id
                        WHERE (CAST(:author AS bigint) IS NULL OR p.author_id = :author)
                          AND p.paid_on BETWEEN :from AND :to
                        ORDER BY p.paid_on DESC, p.id DESC
                        """)
                .param("author", authorId)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> new PayoutRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("author_public_id", UUID.class),
                        rs.getString("author_name"),
                        rs.getObject("book_public_id", UUID.class),
                        titles.get(rs.getObject("book_id", Long.class)),
                        rs.getBigDecimal("amount"),
                        rs.getDate("paid_on").toLocalDate(),
                        rs.getString("method"),
                        rs.getString("reference"),
                        rs.getString("note")))
                .list();
    }

    public void insertPayout(PayoutForm form, long authorId, Long bookId, Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("author", authorId);
        params.put("book", bookId);
        params.put("amount", form.amount());
        params.put("paid", form.paidOn());
        params.put("method", form.method());
        params.put("reference", form.reference());
        params.put("note", form.note());
        params.put("user", userId);
        db.sql("""
                        INSERT INTO royalty_payouts (author_id, book_id, amount, paid_on, method,
                                                     reference, note, created_by)
                        VALUES (:author, :book, :amount, :paid, :method, :reference, :note, :user)
                        """)
                .params(params)
                .update();
    }

    // ---------------------------------------------------------------- who is owed what

    /** A writer as the finance screens name one: inside by number, outside by random id. */
    public record AuthorName(long id, UUID publicId, String name) {
    }

    /** Every author who has at least one agreement, with the books those agreements cover. */
    public List<AuthorName> authorsWithAgreements() {
        return db.sql("""
                        SELECT DISTINCT a.id, a.public_id, a.name
                        FROM agreements ag JOIN authors a ON a.id = ag.author_id
                        ORDER BY a.name
                        """)
                .query(FinanceRepository::toAuthorName)
                .list();
    }

    public List<Long> booksOfAuthorAgreements(long authorId) {
        return db.sql("SELECT DISTINCT book_id FROM agreements WHERE author_id = :author")
                .param("author", authorId)
                .query(Long.class)
                .list();
    }

    public List<AuthorName> authorsOfBookAgreements(long bookId) {
        return db.sql("""
                        SELECT DISTINCT a.id, a.public_id, a.name
                        FROM agreements ag JOIN authors a ON a.id = ag.author_id
                        WHERE ag.book_id = :book
                        ORDER BY a.name
                        """)
                .param("book", bookId)
                .query(FinanceRepository::toAuthorName)
                .list();
    }

    private static AuthorName toAuthorName(ResultSet rs, int rowNum) throws SQLException {
        return new AuthorName(rs.getLong("id"), rs.getObject("public_id", UUID.class),
                rs.getString("name"));
    }

    // ---------------------------------------------------------------- open invoices

    /**
     * What is still to be collected. A credit invoice is left out: the invoice it credits is
     * already closed, so counting the credit as well would take the total below zero.
     */
    public BigDecimal invoicesOpen() {
        return Money.cents(db.sql("""
                        SELECT COALESCE(SUM(total - paid_amount), 0) AS total
                        FROM invoices WHERE status IN ('DRAFT', 'SENT') AND type <> 'CREDIT'
                        """)
                .query(BigDecimal.class)
                .single());
    }

    // ---------------------------------------------------------------- mapping

    private SalesTotals toTotals(ResultSet rs, int rowNum) throws SQLException {
        return new SalesTotals(
                rs.getInt("copies"),
                rs.getBigDecimal("gross"),
                rs.getBigDecimal("vat"),
                rs.getBigDecimal("net"));
    }
}
