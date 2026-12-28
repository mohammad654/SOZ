package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.db.SortColumns;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.page.PageQuery;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Orders, discount codes, shipping rates and withdrawals, as staff read and change them. */
@Repository
public class AdminShopRepository {

    private static final SortColumns ORDER_SORT = new SortColumns(Map.of(
            "created", "o.created_at",
            "number", "o.number",
            "total", "o.total",
            "status", "o.status"), "created");

    private final JdbcClient db;
    private final Json json;

    public AdminShopRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- orders

    public long countOrders(String status, String search) {
        return db.sql("""
                        SELECT count(*) FROM orders o
                        WHERE (CAST(:status AS text) IS NULL OR o.status = :status)
                          AND (CAST(:search AS text) IS NULL
                               OR o.number ILIKE :searchLike
                               OR lower(o.email) LIKE :searchLike)
                        """)
                .param("status", status)
                .param("search", search)
                .param("searchLike", searchPattern(search))
                .query(Long.class)
                .single();
    }

    public List<AdminDtos.OrderRow> orders(String status, String search, PageQuery paging) {
        return db.sql("""
                        SELECT o.public_id, o.number, o.token, o.status, o.email, o.first_name, o.last_name,
                               o.country, o.total, o.carrier, o.tracking_code, o.created_at,
                               COALESCE(SUM(i.quantity), 0) AS items
                        FROM orders o
                        LEFT JOIN order_items i ON i.order_id = o.id
                        WHERE (CAST(:status AS text) IS NULL OR o.status = :status)
                          AND (CAST(:search AS text) IS NULL
                               OR o.number ILIKE :searchLike
                               OR lower(o.email) LIKE :searchLike)
                        GROUP BY o.id
                        ORDER BY %s
                        LIMIT :size OFFSET :offset
                        """.formatted(ORDER_SORT.orderBy(paging.sort())))
                .param("status", status)
                .param("search", search)
                .param("searchLike", searchPattern(search))
                .param("size", paging.size())
                .param("offset", paging.offset())
                .query(this::toOrderRow)
                .list();
    }

    public Optional<AdminDtos.OrderRow> order(long id) {
        return db.sql("""
                        SELECT o.public_id, o.number, o.token, o.status, o.email, o.first_name, o.last_name,
                               o.country, o.total, o.carrier, o.tracking_code, o.created_at,
                               COALESCE(SUM(i.quantity), 0) AS items
                        FROM orders o
                        LEFT JOIN order_items i ON i.order_id = o.id
                        WHERE o.id = :id
                        GROUP BY o.id
                        """)
                .param("id", id)
                .query(this::toOrderRow)
                .optional();
    }

    public Optional<OrderExtras> orderExtras(long id) {
        return db.sql("""
                        SELECT address_line1, address_line2, postal_code, city, phone, note, language,
                               items_total, shipping_amount, discount_amount, vat_amount, discount_code,
                               quote_expires_at, payment_due_at, paid_at, shipped_at, delivered_at,
                               refunded_at
                        FROM orders WHERE id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new OrderExtras(
                        rs.getString("address_line1"),
                        rs.getString("address_line2"),
                        rs.getString("postal_code"),
                        rs.getString("city"),
                        rs.getString("phone"),
                        rs.getString("note"),
                        rs.getString("language"),
                        rs.getBigDecimal("items_total"),
                        rs.getBigDecimal("shipping_amount"),
                        rs.getBigDecimal("discount_amount"),
                        rs.getBigDecimal("vat_amount"),
                        rs.getString("discount_code"),
                        instant(rs, "quote_expires_at"),
                        instant(rs, "payment_due_at"),
                        instant(rs, "paid_at"),
                        instant(rs, "shipped_at"),
                        instant(rs, "delivered_at"),
                        instant(rs, "refunded_at")))
                .optional();
    }

    public List<AdminDtos.OrderItemRow> lines(long orderId) {
        return db.sql("""
                        SELECT i.public_id, b.public_id AS book_public_id, i.title, i.quantity,
                               i.unit_price, i.line_total
                        FROM order_items i
                        LEFT JOIN books b ON b.id = i.book_id
                        WHERE i.order_id = :id ORDER BY i.id
                        """)
                .param("id", orderId)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.OrderItemRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("book_public_id", UUID.class),
                        rs.getString("title"),
                        rs.getInt("quantity"),
                        rs.getBigDecimal("unit_price"),
                        rs.getBigDecimal("line_total")))
                .list();
    }

    public List<AdminDtos.PaymentRow> payments(long orderId) {
        return db.sql("""
                        SELECT public_id, provider, provider_payment_id, method, status, amount,
                               created_at
                        FROM payments WHERE order_id = :id ORDER BY created_at DESC
                        """)
                .param("id", orderId)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.PaymentRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("provider"),
                        rs.getString("provider_payment_id"),
                        rs.getString("method"),
                        rs.getString("status"),
                        rs.getBigDecimal("amount"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    /**
     * The carriers that have already carried a parcel, the busiest first. The admin chooses from
     * this list instead of typing the same name again, and a name that is not in it yet is added
     * by hand on the order itself.
     */
    public List<String> carriers() {
        return db.sql("""
                        SELECT carrier
                        FROM orders
                        WHERE carrier IS NOT NULL AND btrim(carrier) <> ''
                        GROUP BY carrier
                        ORDER BY count(*) DESC, carrier
                        LIMIT 50
                        """)
                .query(String.class)
                .list();
    }

    /**
     * Removes an order that was never paid. Its lines, payments and withdrawal go with it; a
     * sale or an invoice that points at it keeps its own row and loses the pointer. The rule
     * stands in the query itself, so an order paid in the meantime is never removed.
     */
    public boolean deleteUnpaid(long id) {
        return db.sql("""
                        DELETE FROM orders
                        WHERE id = :id
                          AND paid_at IS NULL
                          AND NOT EXISTS (SELECT 1 FROM payments p
                                           WHERE p.order_id = orders.id AND p.paid_at IS NOT NULL)
                        """)
                .param("id", id)
                .update() == 1;
    }

    /**
     * The shop's pipeline: how many orders stand in each status, the quotation among them, so
     * the tiles add up to the whole list; the counts are made in the database, never by reading
     * the rows.
     */
    public List<AdminDtos.StatusCount> ordersByStatus() {
        return db.sql("""
                        SELECT status, count(*) AS orders
                        FROM orders
                        GROUP BY status
                        ORDER BY count(*) DESC, status
                        """)
                .query((ResultSet rs, int rowNum) ->
                        new AdminDtos.StatusCount(rs.getString("status"), rs.getInt("orders")))
                .list();
    }

    /**
     * Orders per day over a window, counted on the Dutch calendar day (§1) and with the empty days
     * in the list, so the chart keeps its shape when a day is quiet.
     *
     * <p>The join is bounded twice: once on the stored moment, which an index can use and which
     * reaches a day wide on either side so no time zone can lose an order, and once on the Dutch
     * day itself, which decides. Without the first, the whole orders table would be read.
     */
    public List<AdminDtos.DayCount> ordersPerDay(LocalDate from, LocalDate to) {
        return db.sql("""
                        SELECT g.day::date AS day, count(o.id) AS orders
                        FROM generate_series(CAST(:from AS date), CAST(:to AS date),
                                             interval '1 day') AS g(day)
                        LEFT JOIN orders o
                               ON o.created_at >= CAST(:from AS date) - interval '1 day'
                              AND o.created_at < CAST(:to AS date) + interval '2 days'
                              AND (o.created_at AT TIME ZONE 'Europe/Amsterdam')::date = g.day::date
                              AND o.status <> 'QUOTE'
                        GROUP BY g.day
                        ORDER BY g.day
                        """)
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs, int rowNum) ->
                        new AdminDtos.DayCount(rs.getObject("day", LocalDate.class), rs.getInt("orders")))
                .list();
    }

    /**
     * The titles that sell, in copies, over a window. Only orders that were really paid count, and
     * the sum is made in the database so the list stays short however many orders there are. The
     * stored moment is bounded as well as the Dutch day, so orders_status_idx carries the search.
     */
    public List<AdminDtos.TopBookRow> topBooks(LocalDate from, int limit, String language) {
        return db.sql("""
                        SELECT b.public_id AS book_public_id, b.slug, b.title, SUM(i.quantity) AS copies
                        FROM order_items i
                        JOIN orders o ON o.id = i.order_id
                        JOIN books b ON b.id = i.book_id
                        WHERE o.status IN ('PAID', 'PACKED', 'SHIPPED', 'DELIVERED')
                          AND o.created_at >= CAST(:from AS date) - interval '1 day'
                          AND (o.created_at AT TIME ZONE 'Europe/Amsterdam')::date >= CAST(:from AS date)
                        GROUP BY b.public_id, b.slug, b.title
                        ORDER BY copies DESC, b.slug
                        LIMIT :limit
                        """)
                .param("from", from)
                .param("limit", limit)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.TopBookRow(
                        rs.getObject("book_public_id", UUID.class),
                        rs.getString("slug"),
                        json.readText(rs.getString("title")).in(language),
                        rs.getInt("copies")))
                .list();
    }

    public int countByStatus(String status) {
        return db.sql("SELECT count(*) FROM orders WHERE status = :status")
                .param("status", status)
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- removal

    /** How often a code has been used, so one that was never used may be cleared away. */
    public Optional<Integer> discountUses(long id) {
        return db.sql("SELECT used_count FROM discount_codes WHERE id = :id")
                .param("id", id)
                .query(Integer.class)
                .optional();
    }

    public void deleteDiscount(long id) {
        if (db.sql("DELETE FROM discount_codes WHERE id = :id").param("id", id).update() == 0) {
            throw ApiException.notFound();
        }
    }

    // ---------------------------------------------------------------- discounts

    public List<AdminDtos.DiscountRow> discounts() {
        return db.sql("""
                        SELECT public_id, code, percentage, starts_on, ends_on, max_uses,
                               used_count, active
                        FROM discount_codes ORDER BY active DESC, code
                        """)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.DiscountRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("code"),
                        rs.getBigDecimal("percentage"),
                        date(rs, "starts_on"),
                        date(rs, "ends_on"),
                        rs.getObject("max_uses", Integer.class),
                        rs.getInt("used_count"),
                        rs.getBoolean("active")))
                .list();
    }

    public long insertDiscount(AdminRequests.DiscountForm form) {
        return db.sql("""
                        INSERT INTO discount_codes (code, percentage, starts_on, ends_on, max_uses, active)
                        VALUES (:code, :percentage, :startsOn, :endsOn, :maxUses, :active)
                        RETURNING id
                        """)
                .params(discountParams(form))
                .query(Long.class)
                .single();
    }

    public void updateDiscount(long id, AdminRequests.DiscountForm form) {
        int changed = db.sql("""
                        UPDATE discount_codes SET code = :code, percentage = :percentage,
                               starts_on = :startsOn, ends_on = :endsOn, max_uses = :maxUses,
                               active = :active
                        WHERE id = :id
                        """)
                .params(discountParams(form))
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    private Map<String, Object> discountParams(AdminRequests.DiscountForm form) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("code", form.code().toUpperCase(java.util.Locale.ROOT));
        params.put("percentage", form.percentage());
        params.put("startsOn", form.startsOn());
        params.put("endsOn", form.endsOn());
        params.put("maxUses", form.maxUses());
        params.put("active", form.active());
        return params;
    }

    // ---------------------------------------------------------------- shipping

    public List<AdminDtos.ShippingRow> shipping() {
        return db.sql("""
                        SELECT public_id, zone, countries, max_weight_grams, amount, delivery_days,
                               to_confirm, sort_order
                        FROM shipping_rates ORDER BY sort_order, zone, max_weight_grams
                        """)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.ShippingRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("zone"),
                        countries(rs),
                        rs.getInt("max_weight_grams"),
                        rs.getBigDecimal("amount"),
                        rs.getString("delivery_days"),
                        rs.getBoolean("to_confirm"),
                        rs.getInt("sort_order")))
                .list();
    }

    public long insertShipping(AdminRequests.ShippingForm form) {
        return db.sql("""
                        INSERT INTO shipping_rates (zone, countries, max_weight_grams, amount,
                                                    delivery_days, to_confirm, sort_order)
                        VALUES (:zone, COALESCE(string_to_array(NULLIF(:countries, ''), ','), '{}'),
                                :weight, :amount, :days, :toConfirm, :order)
                        RETURNING id
                        """)
                .params(shippingParams(form))
                .query(Long.class)
                .single();
    }

    public void updateShipping(long id, AdminRequests.ShippingForm form) {
        int changed = db.sql("""
                        UPDATE shipping_rates
                        SET zone = :zone,
                            countries = COALESCE(string_to_array(NULLIF(:countries, ''), ','), '{}'),
                            max_weight_grams = :weight, amount = :amount, delivery_days = :days,
                            to_confirm = :toConfirm, sort_order = :order
                        WHERE id = :id
                        """)
                .params(shippingParams(form))
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    private Map<String, Object> shippingParams(AdminRequests.ShippingForm form) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("zone", form.zone());
        params.put("countries", form.countries() == null ? "" : String.join(",", form.countries()));
        params.put("weight", form.maxWeightGrams());
        params.put("amount", form.amount());
        params.put("days", form.deliveryDays() == null || form.deliveryDays().isBlank()
                ? null : form.deliveryDays());
        params.put("toConfirm", form.toConfirm());
        params.put("order", form.sortOrder());
        return params;
    }

    // ---------------------------------------------------------------- withdrawals

    public List<AdminDtos.WithdrawalRow> withdrawals(boolean openOnly) {
        return db.sql("""
                        SELECT w.public_id, o.public_id AS order_public_id, o.number, w.email,
                               w.reason, w.confirmed_at, w.handled_at, w.note
                        FROM withdrawals w
                        JOIN orders o ON o.id = w.order_id
                        WHERE NOT :openOnly OR w.handled_at IS NULL
                        ORDER BY w.created_at DESC
                        LIMIT 500
                        """)
                .param("openOnly", openOnly)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.WithdrawalRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getObject("order_public_id", UUID.class),
                        rs.getString("number"),
                        rs.getString("email"),
                        rs.getString("reason"),
                        rs.getTimestamp("confirmed_at").toInstant(),
                        instant(rs, "handled_at"),
                        rs.getString("note")))
                .list();
    }

    public void handleWithdrawal(long id, long staffUserId, String note) {
        int changed = db.sql("""
                        UPDATE withdrawals SET handled_at = now(), handled_by = :by, note = :note
                        WHERE id = :id AND handled_at IS NULL
                        """)
                .param("id", id)
                .param("by", staffUserId)
                .param("note", note)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    public int countOpenWithdrawals() {
        return db.sql("SELECT count(*) FROM withdrawals WHERE handled_at IS NULL")
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- mapping

    private AdminDtos.OrderRow toOrderRow(ResultSet rs, int rowNum) throws SQLException {
        String first = rs.getString("first_name");
        String last = rs.getString("last_name");
        return new AdminDtos.OrderRow(
                rs.getObject("public_id", UUID.class),
                rs.getString("number"),
                rs.getString("token"),
                rs.getString("status"),
                rs.getString("email"),
                ((first == null ? "" : first) + " " + (last == null ? "" : last)).trim(),
                rs.getString("country"),
                rs.getBigDecimal("total"),
                rs.getInt("items"),
                rs.getString("carrier"),
                rs.getString("tracking_code"),
                rs.getTimestamp("created_at").toInstant());
    }

    private List<String> countries(ResultSet rs) throws SQLException {
        java.sql.Array array = rs.getArray("countries");
        return array == null ? List.of() : List.of((String[]) array.getArray());
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        java.sql.Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private java.time.LocalDate date(ResultSet rs, String column) throws SQLException {
        java.sql.Date value = rs.getDate(column);
        return value == null ? null : value.toLocalDate();
    }

    /** The part of an order that only the admin detail screen needs. */
    public record OrderExtras(
            String addressLine1,
            String addressLine2,
            String postalCode,
            String city,
            String phone,
            String note,
            String language,
            java.math.BigDecimal itemsTotal,
            java.math.BigDecimal shippingAmount,
            java.math.BigDecimal discountAmount,
            java.math.BigDecimal vatAmount,
            String discountCode,
            Instant quoteExpiresAt,
            Instant paymentDueAt,
            Instant paidAt,
            Instant shippedAt,
            Instant deliveredAt,
            Instant refundedAt) {
    }

    /** The wildcards live in the parameter, never in the SQL text (§11: named parameters only). */
    private static String searchPattern(String search) {
        return search == null ? null : "%" + search.toLowerCase(Locale.ROOT) + "%";
    }

}
