package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceDetail;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceLineRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceRow;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceLineForm;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Everything an invoice reads and writes. It keeps the number series of a year without a gap and
 * stores the amounts it is given; the amounts themselves are worked out in {@link InvoiceService}.
 */
@Repository
public class InvoiceRepository {

    private final JdbcClient db;

    public InvoiceRepository(JdbcClient db) {
        this.db = db;
    }

    /** The newest invoices, never the whole book: the list grows with every year of business. */
    public List<InvoiceRow> invoiceRows(String status, int limit) {
        return db.sql("""
                        SELECT public_id, number, type, status, customer_name, issued_on, due_on,
                               subtotal, vat_amount, total, paid_amount
                        FROM invoices
                        WHERE (CAST(:status AS text) IS NULL OR status = :status)
                        ORDER BY issued_on DESC, id DESC
                        LIMIT :limit
                        """)
                .param("status", status)
                .param("limit", limit)
                .query(this::toInvoiceRow)
                .list();
    }

    public InvoiceDetail invoice(long id) {
        List<InvoiceLineRow> lines = db.sql("""
                        SELECT public_id, description, quantity, unit_price, vat_rate, line_total,
                               line_vat
                        FROM invoice_lines WHERE invoice_id = :id ORDER BY sort_order, id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new InvoiceLineRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("description"),
                        rs.getBigDecimal("quantity"),
                        rs.getBigDecimal("unit_price"),
                        rs.getBigDecimal("vat_rate"),
                        rs.getBigDecimal("line_total"),
                        rs.getBigDecimal("line_vat")))
                .list();
        return db.sql("""
                        SELECT i.public_id, i.number, i.type, i.status, i.customer_name,
                               i.issued_on, i.due_on, i.subtotal, i.vat_amount, i.total,
                               i.paid_amount, a.public_id AS author_public_id,
                               a.name AS author_name, o.public_id AS order_public_id,
                               o.number AS order_number, i.customer_address, i.customer_email,
                               i.note, c.public_id AS credit_of_public_id,
                               c.number AS credit_of_number
                        FROM invoices i
                        LEFT JOIN authors a ON a.id = i.author_id
                        LEFT JOIN orders o ON o.id = i.order_id
                        LEFT JOIN invoices c ON c.id = i.credit_of_invoice_id
                        WHERE i.id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new InvoiceDetail(
                        toInvoiceRow(rs, rowNum),
                        rs.getObject("author_public_id", UUID.class),
                        rs.getString("author_name"),
                        rs.getObject("order_public_id", UUID.class),
                        rs.getString("order_number"),
                        rs.getString("customer_address"),
                        rs.getString("customer_email"),
                        rs.getString("note"),
                        rs.getObject("credit_of_public_id", UUID.class),
                        rs.getString("credit_of_number"),
                        lines))
                .optional()
                .orElse(null);
    }

    /**
     * Saves an invoice and takes its number in the same transaction, so the numbers of a year run
     * without a gap even when two people save at the same moment (§9.8).
     */
    @Transactional
    public long insertInvoice(InvoiceForm form, List<BigDecimal[]> lineAmounts, BigDecimal subtotal,
                              BigDecimal vat, BigDecimal total, Long authorId, Long orderId,
                              Long creditOfInvoiceId, Long userId) {
        int year = form.issuedOn().getYear();
        int sequence = nextSequence(year);
        String number = "%d-%04d".formatted(year, sequence);

        Map<String, Object> params = new LinkedHashMap<>();
        params.put("number", number);
        params.put("year", year);
        params.put("sequence", sequence);
        params.put("type", form.type());
        params.put("author", authorId);
        params.put("order", orderId);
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

    /**
     * The next number of the year. Two people saving in the same second would both read the same
     * highest number, so one of them would be refused by the unique rule and lose their invoice.
     * The lock below is held until the transaction ends, so the second caller waits a moment and
     * then reads the number the first one really took. It is a lock on a number, not on a table:
     * nothing else in the database is kept waiting (§9.8).
     */
    private int nextSequence(int year) {
        db.sql("SELECT pg_advisory_xact_lock(hashtext('soz-invoice-year-' || :year))")
                .param("year", year)
                .query(String.class)
                .optional();
        return db.sql("""
                        SELECT COALESCE(MAX(sequence), 0) + 1 AS next
                        FROM invoices WHERE year = :year
                        """)
                .param("year", year)
                .query(Integer.class)
                .single();
    }

    public int markInvoiceSent(long id) {
        return db.sql("""
                        UPDATE invoices SET status = 'SENT', sent_at = now()
                        WHERE id = :id AND status = 'DRAFT'
                        """)
                .param("id", id)
                .update();
    }

    /**
     * A payment raises what is paid, and closes the invoice once nothing is left open. The day the
     * owner says the money arrived is the day that is stored, not the day it was typed in.
     */
    public int addInvoicePayment(long id, BigDecimal amount, Instant paidAt) {
        return db.sql("""
                        UPDATE invoices
                        SET paid_amount = paid_amount + :amount,
                            status = CASE WHEN paid_amount + :amount >= total THEN 'PAID' ELSE status END,
                            paid_at = CASE WHEN paid_amount + :amount >= total THEN :paidAt ELSE paid_at END
                        WHERE id = :id AND status IN ('DRAFT', 'SENT')
                        """)
                .param("id", id)
                .param("amount", amount)
                .param("paidAt", java.sql.Timestamp.from(paidAt))
                .update();
    }

    public int markInvoiceCredited(long id) {
        return db.sql("UPDATE invoices SET status = 'CREDITED' WHERE id = :id AND status <> 'CREDITED'")
                .param("id", id)
                .update();
    }

    private InvoiceRow toInvoiceRow(ResultSet rs, int rowNum) throws SQLException {
        BigDecimal total = rs.getBigDecimal("total");
        BigDecimal paid = rs.getBigDecimal("paid_amount");
        return new InvoiceRow(
                rs.getObject("public_id", UUID.class),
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
}
