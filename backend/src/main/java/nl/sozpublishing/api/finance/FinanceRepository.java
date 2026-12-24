package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.finance.FinanceDtos.AgreementRow;
import nl.sozpublishing.api.finance.FinanceDtos.CostRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceDetail;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceLineRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceRow;
import nl.sozpublishing.api.finance.FinanceDtos.PayoutRow;
import nl.sozpublishing.api.finance.FinanceDtos.SaleRow;
import nl.sozpublishing.api.finance.FinanceRequests.CostForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceLineForm;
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
                        SELECT s.id, s.book_id, s.channel, s.order_id, o.number AS order_number,
                               s.sold_on, s.quantity, s.gross_amount, s.vat_amount, s.net_amount,
                               s.correction, s.note
                        FROM sales s
                        LEFT JOIN orders o ON o.id = s.order_id
                        WHERE (CAST(:book AS bigint) IS NULL OR s.book_id = :book)
                          AND s.sold_on BETWEEN :from AND :to
                        ORDER BY s.sold_on DESC, s.id DESC
                        """)
                .param("book", bookId)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> new SaleRow(
                        rs.getLong("id"),
                        rs.getLong("book_id"),
                        titles.getOrDefault(rs.getLong("book_id"), ""),
                        rs.getString("channel"),
                        rs.getObject("order_id", Long.class),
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
    public void insertSale(ManualSaleForm form, BigDecimal gross, BigDecimal vat, BigDecimal net,
                           Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("book", form.bookId());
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
                        SELECT c.id, c.book_id, c.project_id, p.title AS project_title, c.description,
                               c.category, c.amount, c.vat_amount, c.supplier, c.incurred_on
                        FROM costs c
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
                        rs.getLong("id"),
                        rs.getObject("book_id", Long.class),
                        titles.get(rs.getObject("book_id", Long.class)),
                        rs.getObject("project_id", Long.class),
                        rs.getString("project_title"),
                        rs.getString("description"),
                        rs.getString("category"),
                        rs.getBigDecimal("amount"),
                        rs.getBigDecimal("vat_amount"),
                        rs.getString("supplier"),
                        rs.getDate("incurred_on").toLocalDate()))
                .list();
    }

    public void insertCost(CostForm form, Long userId) {
        db.sql("""
                        INSERT INTO costs (book_id, project_id, description, category, amount,
                                           vat_amount, supplier, incurred_on, created_by)
                        VALUES (:book, :project, :description, :category, :amount, :vat, :supplier,
                                :incurred, :user)
                        """)
                .params(costParams(form, userId))
                .update();
    }

    public int updateCost(long id, CostForm form) {
        Map<String, Object> params = costParams(form, null);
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

    private Map<String, Object> costParams(CostForm form, Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("book", form.bookId());
        params.put("project", form.projectId());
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
                        SELECT ag.id, ag.author_id, a.name AS author_name, ag.book_id, ag.model,
                               ag.share, ag.amount_per_copy, ag.advance, ag.starts_on, ag.ends_on,
                               ag.note
                        FROM agreements ag
                        JOIN authors a ON a.id = ag.author_id
                        WHERE (CAST(:author AS bigint) IS NULL OR ag.author_id = :author)
                          AND (CAST(:book AS bigint) IS NULL OR ag.book_id = :book)
                        ORDER BY ag.starts_on DESC, ag.id DESC
                        """)
                .param("author", authorId)
                .param("book", bookId)
                .query((ResultSet rs, int rowNum) -> new AgreementRow(
                        rs.getLong("id"),
                        rs.getLong("author_id"),
                        rs.getString("author_name"),
                        rs.getLong("book_id"),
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

    public long insertAgreement(FinanceRequests.AgreementForm form, Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("author", form.authorId());
        params.put("book", form.bookId());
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
                        SELECT p.id, p.author_id, a.name AS author_name, p.book_id, p.amount,
                               p.paid_on, p.method, p.reference, p.note
                        FROM royalty_payouts p
                        JOIN authors a ON a.id = p.author_id
                        WHERE (CAST(:author AS bigint) IS NULL OR p.author_id = :author)
                          AND p.paid_on BETWEEN :from AND :to
                        ORDER BY p.paid_on DESC, p.id DESC
                        """)
                .param("author", authorId)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) -> new PayoutRow(
                        rs.getLong("id"),
                        rs.getLong("author_id"),
                        rs.getString("author_name"),
                        rs.getObject("book_id", Long.class),
                        titles.get(rs.getObject("book_id", Long.class)),
                        rs.getBigDecimal("amount"),
                        rs.getDate("paid_on").toLocalDate(),
                        rs.getString("method"),
                        rs.getString("reference"),
                        rs.getString("note")))
                .list();
    }

    public void insertPayout(PayoutForm form, Long userId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("author", form.authorId());
        params.put("book", form.bookId());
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

    /** Every author who has at least one agreement, with the books those agreements cover. */
    public Map<Long, String> authorsWithAgreements() {
        Map<Long, String> authors = new LinkedHashMap<>();
        db.sql("""
                        SELECT DISTINCT a.id, a.name
                        FROM agreements ag JOIN authors a ON a.id = ag.author_id
                        ORDER BY a.name
                        """)
                .query((ResultSet rs, int rowNum) -> Map.entry(rs.getLong("id"), rs.getString("name")))
                .list()
                .forEach(entry -> authors.put(entry.getKey(), entry.getValue()));
        return authors;
    }

    public List<Long> booksOfAuthorAgreements(long authorId) {
        return db.sql("SELECT DISTINCT book_id FROM agreements WHERE author_id = :author")
                .param("author", authorId)
                .query(Long.class)
                .list();
    }

    public List<Long> authorsOfBookAgreements(long bookId) {
        return db.sql("SELECT DISTINCT author_id FROM agreements WHERE book_id = :book")
                .param("book", bookId)
                .query(Long.class)
                .list();
    }

    public String authorName(long authorId) {
        return db.sql("SELECT name FROM authors WHERE id = :id")
                .param("id", authorId)
                .query(String.class)
                .optional()
                .orElse("");
    }

    // ---------------------------------------------------------------- invoices

    public BigDecimal invoicesOpen() {
        return Money.cents(db.sql("""
                        SELECT COALESCE(SUM(total - paid_amount), 0) AS total
                        FROM invoices WHERE status IN ('DRAFT', 'SENT')
                        """)
                .query(BigDecimal.class)
                .single());
    }

    public List<InvoiceRow> invoiceRows(String status) {
        return db.sql("""
                        SELECT id, number, type, status, customer_name, issued_on, due_on, subtotal,
                               vat_amount, total, paid_amount
                        FROM invoices
                        WHERE (CAST(:status AS text) IS NULL OR status = :status)
                        ORDER BY issued_on DESC, id DESC
                        """)
                .param("status", status)
                .query(this::toInvoiceRow)
                .list();
    }

    public InvoiceDetail invoice(long id) {
        List<InvoiceLineRow> lines = db.sql("""
                        SELECT id, description, quantity, unit_price, vat_rate, line_total, line_vat
                        FROM invoice_lines WHERE invoice_id = :id ORDER BY sort_order, id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new InvoiceLineRow(
                        rs.getLong("id"),
                        rs.getString("description"),
                        rs.getBigDecimal("quantity"),
                        rs.getBigDecimal("unit_price"),
                        rs.getBigDecimal("vat_rate"),
                        rs.getBigDecimal("line_total"),
                        rs.getBigDecimal("line_vat")))
                .list();
        return db.sql("""
                        SELECT i.id, i.number, i.type, i.status, i.customer_name, i.issued_on,
                               i.due_on, i.subtotal, i.vat_amount, i.total, i.paid_amount,
                               i.author_id, a.name AS author_name, i.order_id,
                               o.number AS order_number, i.customer_address, i.customer_email,
                               i.note, i.credit_of_invoice_id, c.number AS credit_of_number
                        FROM invoices i
                        LEFT JOIN authors a ON a.id = i.author_id
                        LEFT JOIN orders o ON o.id = i.order_id
                        LEFT JOIN invoices c ON c.id = i.credit_of_invoice_id
                        WHERE i.id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new InvoiceDetail(
                        toInvoiceRow(rs, rowNum),
                        rs.getObject("author_id", Long.class),
                        rs.getString("author_name"),
                        rs.getObject("order_id", Long.class),
                        rs.getString("order_number"),
                        rs.getString("customer_address"),
                        rs.getString("customer_email"),
                        rs.getString("note"),
                        rs.getObject("credit_of_invoice_id", Long.class),
                        rs.getString("credit_of_number"),
                        lines))
                .optional()
                .orElse(null);
    }

    public String invoiceStatus(long id) {
        return db.sql("SELECT status FROM invoices WHERE id = :id")
                .param("id", id)
                .query(String.class)
                .optional()
                .orElse(null);
    }

    /**
     * Saves an invoice and takes its number in the same transaction, so the numbers of a year run
     * without a gap even when two people save at the same moment (§9.8).
     */
    @Transactional
    public long insertInvoice(InvoiceForm form, List<BigDecimal[]> lineAmounts, BigDecimal subtotal,
                              BigDecimal vat, BigDecimal total, Long creditOfInvoiceId, Long userId) {
        int year = form.issuedOn().getYear();
        int sequence = nextSequence(year);
        String number = "%d-%04d".formatted(year, sequence);

        Map<String, Object> params = new LinkedHashMap<>();
        params.put("number", number);
        params.put("year", year);
        params.put("sequence", sequence);
        params.put("type", form.type());
        params.put("author", form.authorId());
        params.put("order", form.orderId());
        params.put("name", form.customerName());
        params.put("address", form.customerAddress());
        params.put("email", form.customerEmail());
        params.put("issued", form.issuedOn());
        params.put("due", form.dueOn());
        params.put("subtotal", subtotal);
        params.put("vat", vat);
        params.put("total", total);
        params.put("credit", creditOfInvoiceId);
        params.put("note", form.note());
        params.put("user", userId);
        long id = db.sql("""
                        INSERT INTO invoices (number, year, sequence, type, status, author_id,
                                              order_id, customer_name, customer_address,
                                              customer_email, issued_on, due_on, subtotal,
                                              vat_amount, total, credit_of_invoice_id, note,
                                              created_by)
                        VALUES (:number, :year, :sequence, :type, 'DRAFT', :author, :order, :name,
                                :address, :email, :issued, :due, :subtotal, :vat, :total, :credit,
                                :note, :user)
                        RETURNING id
                        """)
                .params(params)
                .query(Long.class)
                .single();

        List<InvoiceLineForm> lines = form.lines();
        for (int i = 0; i < lines.size(); i++) {
            InvoiceLineForm line = lines.get(i);
            BigDecimal[] amounts = lineAmounts.get(i);
            db.sql("""
                            INSERT INTO invoice_lines (invoice_id, description, quantity, unit_price,
                                                       vat_rate, line_total, line_vat, sort_order)
                            VALUES (:invoice, :description, :quantity, :price, :rate, :total, :vat,
                                    :sort)
                            """)
                    .param("invoice", id)
                    .param("description", line.description())
                    .param("quantity", line.quantity())
                    .param("price", line.unitPrice())
                    .param("rate", line.vatRate())
                    .param("total", amounts[0])
                    .param("vat", amounts[1])
                    .param("sort", i)
                    .update();
        }
        return id;
    }

    private int nextSequence(int year) {
        return db.sql("""
                        SELECT COALESCE(MAX(sequence), 0) + 1 AS next
                        FROM invoices WHERE year = :year
                        """)
                .param("year", year)
                .query(Integer.class)
                .single();
    }

    /** An invoice that is not there is a 404, not a conflict about its state. */
    public boolean invoiceExists(long id) {
        return Boolean.TRUE.equals(db.sql("SELECT EXISTS (SELECT 1 FROM invoices WHERE id = :id)")
                .param("id", id)
                .query(Boolean.class)
                .single());
    }

    public int markInvoiceSent(long id) {
        return db.sql("""
                        UPDATE invoices SET status = 'SENT', sent_at = now()
                        WHERE id = :id AND status = 'DRAFT'
                        """)
                .param("id", id)
                .update();
    }

    /** A payment raises what is paid, and closes the invoice once nothing is left open. */
    public int addInvoicePayment(long id, BigDecimal amount) {
        return db.sql("""
                        UPDATE invoices
                        SET paid_amount = paid_amount + :amount,
                            status = CASE WHEN paid_amount + :amount >= total THEN 'PAID' ELSE status END,
                            paid_at = CASE WHEN paid_amount + :amount >= total THEN now() ELSE paid_at END
                        WHERE id = :id AND status IN ('DRAFT', 'SENT')
                        """)
                .param("id", id)
                .param("amount", amount)
                .update();
    }

    public int markInvoiceCredited(long id) {
        return db.sql("UPDATE invoices SET status = 'CREDITED' WHERE id = :id AND status <> 'CREDITED'")
                .param("id", id)
                .update();
    }

    // ---------------------------------------------------------------- mapping

    private InvoiceRow toInvoiceRow(ResultSet rs, int rowNum) throws SQLException {
        BigDecimal total = rs.getBigDecimal("total");
        BigDecimal paid = rs.getBigDecimal("paid_amount");
        return new InvoiceRow(
                rs.getLong("id"),
                rs.getString("number"),
                rs.getString("type"),
                rs.getString("status"),
                rs.getString("customer_name"),
                rs.getDate("issued_on").toLocalDate(),
                rs.getDate("due_on") == null ? null : rs.getDate("due_on").toLocalDate(),
                rs.getBigDecimal("subtotal"),
                rs.getBigDecimal("vat_amount"),
                total,
                paid,
                Money.cents(total.subtract(paid)));
    }

    private SalesTotals toTotals(ResultSet rs, int rowNum) throws SQLException {
        return new SalesTotals(
                rs.getInt("copies"),
                rs.getBigDecimal("gross"),
                rs.getBigDecimal("vat"),
                rs.getBigDecimal("net"));
    }
}
