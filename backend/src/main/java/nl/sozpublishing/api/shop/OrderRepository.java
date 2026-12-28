package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.common.db.SqlTime;
import nl.sozpublishing.api.common.storage.FileUrls;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Every query about orders. Ownership is part of the query: an order is reached by its secret
 * token or by number together with the email, never by guessing an id (§11).
 */
@Repository
public class OrderRepository {

    private static final String COLUMNS = """
            o.id, o.number, o.token, o.status, o.user_id, o.email, o.first_name, o.last_name, o.phone,
            o.address_line1, o.address_line2, o.postal_code, o.city, o.country, o.language, o.note,
            o.items_total, o.shipping_amount, o.discount_amount, o.vat_amount, o.total, o.currency,
            o.discount_code, o.quote_expires_at, o.payment_due_at, o.tracking_code, o.carrier,
            o.created_at, o.paid_at, o.shipped_at, o.delivered_at, o.cancelled_at, o.refunded_at,
            o.stock_returned_at
            """;

    private final JdbcClient db;

    public OrderRepository(JdbcClient db) {
        this.db = db;
    }

    /**
     * The row's own bigint behind a public id. Everything outside the database names an order by
     * this random id, and an id nobody owns simply finds nothing, so the caller gets a 404.
     */
    public Optional<Long> idOfPublicId(UUID publicId) {
        return db.sql("SELECT id FROM orders WHERE public_id = :publicId")
                .param("publicId", publicId)
                .query(Long.class)
                .optional();
    }

    /** A fresh number, taken from the sequence inside the caller's transaction. */
    public String nextNumber() {
        return db.sql("""
                        SELECT to_char(now() AT TIME ZONE 'Europe/Amsterdam', 'YYYY') || '-'
                               || lpad(nextval('order_number_seq')::text, 6, '0')
                        """)
                .query(String.class)
                .single();
    }

    public long insertQuote(String number, String token, Long userId, ShopRequests.QuoteRequest request,
                            String language, PricedOrder priced, Instant expiresAt) {
        return db.sql("""
                        INSERT INTO orders (number, token, status, user_id, email, first_name, last_name,
                                            phone, address_line1, address_line2, postal_code, city,
                                            country, language, note, items_total, shipping_amount,
                                            discount_amount, vat_amount, total, discount_code,
                                            quote_expires_at)
                        VALUES (:number, :token, 'QUOTE', :userId, :email, :firstName, :lastName,
                                :phone, :address1, :address2, :postalCode, :city,
                                :country, :language, :note, :itemsTotal, :shippingAmount,
                                :discountAmount, :vatAmount, :total, :discountCode,
                                :expiresAt)
                        RETURNING id
                        """)
                .param("number", number)
                .param("token", token)
                .param("userId", userId)
                .param("email", request.email().trim().toLowerCase())
                .param("firstName", blankToNull(request.firstName()))
                .param("lastName", blankToNull(request.lastName()))
                .param("phone", blankToNull(request.phone()))
                .param("address1", blankToNull(request.addressLine1()))
                .param("address2", blankToNull(request.addressLine2()))
                .param("postalCode", blankToNull(request.postalCode()))
                .param("city", blankToNull(request.city()))
                .param("country", priced.country())
                .param("language", language)
                .param("note", blankToNull(request.note()))
                .param("itemsTotal", priced.itemsTotal())
                .param("shippingAmount", priced.shippingAmount())
                .param("discountAmount", priced.discountAmount())
                .param("vatAmount", priced.vatAmount())
                .param("total", priced.total())
                .param("discountCode", priced.discountCode())
                .param("expiresAt", SqlTime.at(expiresAt))
                .query(Long.class)
                .single();
    }

    public void insertItems(long orderId, List<PricedLine> lines) {
        for (PricedLine line : lines) {
            db.sql("""
                    INSERT INTO order_items (order_id, book_id, title, language, quantity, unit_price,
                                             vat_rate, fixed_price, line_total, line_vat)
                    VALUES (:orderId, :bookId, :title, :language, :quantity, :unitPrice,
                            :vatRate, :fixedPrice, :lineTotal, :lineVat)
                    """)
                    .param("orderId", orderId)
                    .param("bookId", line.bookId())
                    .param("title", line.title())
                    .param("language", line.language())
                    .param("quantity", line.quantity())
                    .param("unitPrice", line.unitPrice())
                    .param("vatRate", line.vatRate())
                    .param("fixedPrice", line.fixedPrice())
                    .param("lineTotal", line.lineTotal())
                    .param("lineVat", line.lineVat())
                    .update();
        }
    }

    public Optional<OrderRow> findByToken(String token) {
        return db.sql("SELECT " + COLUMNS + " FROM orders o WHERE o.token = :token")
                .param("token", token)
                .query(this::map)
                .optional();
    }

    public Optional<OrderRow> findById(long id) {
        return db.sql("SELECT " + COLUMNS + " FROM orders o WHERE o.id = :id")
                .param("id", id)
                .query(this::map)
                .optional();
    }

    /** Used by the withdrawal form: both the number and the email must match (D-10). */
    public Optional<OrderRow> findByNumberAndEmail(String number, String email) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM orders o
                         WHERE o.number = :number AND lower(o.email) = lower(:email)
                        """)
                .param("number", number.trim())
                .param("email", email.trim())
                .query(this::map)
                .optional();
    }

    public List<OrderItemRow> itemsOf(long orderId) {
        return db.sql("""
                        SELECT i.id, i.book_id, b.slug, i.title, i.language, i.quantity, i.unit_price,
                               i.vat_rate, i.fixed_price, i.line_total, i.line_vat,
                               (SELECT public_id FROM stored_files WHERE id = b.cover_file_id)
                                   AS cover_file_id
                        FROM order_items i
                        LEFT JOIN books b ON b.id = i.book_id
                        WHERE i.order_id = :orderId
                        ORDER BY i.id
                        """)
                .param("orderId", orderId)
                .query((ResultSet rs, int rowNum) -> new OrderItemRow(
                        rs.getLong("id"),
                        (Long) rs.getObject("book_id"),
                        rs.getString("slug"),
                        rs.getString("title"),
                        rs.getString("language"),
                        rs.getInt("quantity"),
                        rs.getBigDecimal("unit_price"),
                        rs.getBigDecimal("vat_rate"),
                        rs.getBoolean("fixed_price"),
                        rs.getBigDecimal("line_total"),
                        rs.getBigDecimal("line_vat"),
                        FileUrls.publicFile(rs.getObject("cover_file_id", UUID.class))))
                .list();
    }

    /**
     * Lowers the stock of one book in a single statement. It answers false when there were not
     * enough copies, and then nothing has changed (§10).
     */
    public boolean takeStock(long bookId, int quantity) {
        return db.sql("UPDATE books SET stock = stock - :quantity WHERE id = :id AND stock >= :quantity")
                .param("quantity", quantity)
                .param("id", bookId)
                .update() == 1;
    }

    public void recordStockMovement(long bookId, int quantity, String reason, Long orderId, String note) {
        db.sql("""
                INSERT INTO stock_movements (book_id, quantity, reason, order_id, note)
                VALUES (:bookId, :quantity, :reason, :orderId, :note)
                """)
                .param("bookId", bookId)
                .param("quantity", quantity)
                .param("reason", reason)
                .param("orderId", orderId)
                .param("note", note)
                .update();
    }

    /** Gives the copies of a cancelled, failed or expired order back, and only ever once. */
    public boolean claimStockReturn(long orderId) {
        return db.sql("""
                UPDATE orders SET stock_returned_at = now(), updated_at = now()
                WHERE id = :id AND stock_returned_at IS NULL
                """)
                .param("id", orderId)
                .update() == 1;
    }

    public void toPendingPayment(long orderId, Instant dueAt) {
        db.sql("""
                UPDATE orders
                SET status = 'PENDING_PAYMENT', payment_due_at = :dueAt, updated_at = now()
                WHERE id = :id AND status = 'QUOTE'
                """)
                .param("id", orderId)
                .param("dueAt", SqlTime.at(dueAt))
                .update();
    }

    /** Marks an order paid, once. False means someone else got there first. */
    public boolean markPaid(long orderId) {
        return db.sql("""
                UPDATE orders SET status = 'PAID', paid_at = now(), updated_at = now()
                WHERE id = :id AND status IN ('PENDING_PAYMENT', 'QUOTE') AND paid_at IS NULL
                """)
                .param("id", orderId)
                .update() == 1;
    }

    public boolean markStatus(long orderId, String status, String timeColumn, List<String> allowedFrom) {
        String time = switch (timeColumn) {
            case "packed_at", "shipped_at", "delivered_at", "cancelled_at", "refunded_at" -> timeColumn;
            case "" -> null;
            default -> throw new IllegalArgumentException("unknown time column " + timeColumn);
        };
        String setTime = time == null ? "" : ", " + time + " = now()";
        return db.sql("UPDATE orders SET status = :status, updated_at = now()" + setTime
                        + " WHERE id = :id AND status IN (:allowed)")
                .param("status", status)
                .param("id", orderId)
                .param("allowed", allowedFrom)
                .update() == 1;
    }

    public void setTracking(long orderId, String carrier, String trackingCode) {
        db.sql("""
                UPDATE orders SET carrier = :carrier, tracking_code = :tracking, updated_at = now()
                WHERE id = :id
                """)
                .param("carrier", carrier)
                .param("tracking", trackingCode)
                .param("id", orderId)
                .update();
    }

    /** Orders that were never paid in time, oldest first. */
    public List<OrderRow> findOverduePayments(int limit) {
        return db.sql("SELECT " + COLUMNS + """
                         FROM orders o
                         WHERE o.status = 'PENDING_PAYMENT' AND o.payment_due_at < now()
                         ORDER BY o.payment_due_at
                         LIMIT :limit
                        """)
                .param("limit", limit)
                .query(this::map)
                .list();
    }

    /**
     * Quotes nobody turned into an order. They are marked as passed, never deleted: a quote is a
     * price Soz once gave, and the office may still be asked about it.
     */
    public int expirePassedQuotes() {
        return db.sql("""
                UPDATE orders SET status = 'EXPIRED', updated_at = now()
                WHERE status = 'QUOTE' AND quote_expires_at < now()
                """)
                .update();
    }

    /** Links a guest order to an account when the same confirmed email registers later (D-11). */
    public int attachToUser(long userId, String email) {
        return db.sql("""
                UPDATE orders SET user_id = :userId, updated_at = now()
                WHERE user_id IS NULL AND lower(email) = lower(:email)
                """)
                .param("userId", userId)
                .param("email", email)
                .update();
    }

    private OrderRow map(ResultSet rs, int rowNum) throws SQLException {
        return new OrderRow(
                rs.getLong("id"),
                rs.getString("number"),
                rs.getString("token"),
                rs.getString("status"),
                (Long) rs.getObject("user_id"),
                rs.getString("email"),
                rs.getString("first_name"),
                rs.getString("last_name"),
                rs.getString("phone"),
                rs.getString("address_line1"),
                rs.getString("address_line2"),
                rs.getString("postal_code"),
                rs.getString("city"),
                rs.getString("country"),
                rs.getString("language"),
                rs.getString("note"),
                rs.getBigDecimal("items_total"),
                rs.getBigDecimal("shipping_amount"),
                rs.getBigDecimal("discount_amount"),
                rs.getBigDecimal("vat_amount"),
                rs.getBigDecimal("total"),
                rs.getString("currency"),
                rs.getString("discount_code"),
                instant(rs, "quote_expires_at"),
                instant(rs, "payment_due_at"),
                rs.getString("tracking_code"),
                rs.getString("carrier"),
                instant(rs, "created_at"),
                instant(rs, "paid_at"),
                instant(rs, "shipped_at"),
                instant(rs, "delivered_at"),
                instant(rs, "cancelled_at"),
                instant(rs, "refunded_at"),
                instant(rs, "stock_returned_at"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
