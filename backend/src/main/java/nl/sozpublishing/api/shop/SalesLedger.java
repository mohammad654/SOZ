package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.common.config.TimeConfig;
import nl.sozpublishing.api.common.money.Money;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * The sales ledger (§9.5). A paid web order writes a row per book, and nothing is ever edited
 * afterwards: a refund is a new row with a negative quantity and amount.
 */
@Component
public class SalesLedger {

    private final JdbcClient db;

    public SalesLedger(JdbcClient db) {
        this.db = db;
    }

    @Transactional
    public void recordWebshopSale(OrderRow order, List<OrderItemRow> items) {
        LocalDate soldOn = (order.paidAt() == null ? Instant.now() : order.paidAt())
                .atZone(TimeConfig.DUTCH_ZONE)
                .toLocalDate();
        for (OrderItemRow item : items) {
            if (item.bookId() == null || item.quantity() <= 0) {
                continue;
            }
            BigDecimal gross = item.lineTotal();
            BigDecimal vat = item.lineVat();
            db.sql("""
                    INSERT INTO sales (book_id, channel, order_id, order_item_id, sold_on, quantity,
                                       gross_amount, vat_amount, net_amount, correction)
                    SELECT :bookId, 'WEBSHOP', :orderId, :itemId, :soldOn, :quantity,
                           :gross, :vat, :net, false
                    WHERE NOT EXISTS (SELECT 1 FROM sales WHERE order_item_id = :itemId)
                    """)
                    .param("bookId", item.bookId())
                    .param("orderId", order.id())
                    .param("itemId", item.id())
                    .param("soldOn", soldOn)
                    .param("quantity", item.quantity())
                    .param("gross", gross)
                    .param("vat", vat)
                    .param("net", Money.cents(gross.subtract(vat)))
                    .update();
        }
    }

    /** A refund: the same amounts with the other sign, marked as a correction. */
    @Transactional
    public void recordRefund(OrderRow order, List<OrderItemRow> items, String note) {
        LocalDate day = LocalDate.now(TimeConfig.DUTCH_ZONE);
        for (OrderItemRow item : items) {
            if (item.bookId() == null || item.quantity() <= 0) {
                continue;
            }
            BigDecimal gross = item.lineTotal().negate();
            BigDecimal vat = item.lineVat().negate();
            db.sql("""
                    INSERT INTO sales (book_id, channel, order_id, order_item_id, sold_on, quantity,
                                       gross_amount, vat_amount, net_amount, correction, note)
                    VALUES (:bookId, 'WEBSHOP', :orderId, NULL, :soldOn, :quantity,
                            :gross, :vat, :net, true, :note)
                    """)
                    .param("bookId", item.bookId())
                    .param("orderId", order.id())
                    .param("soldOn", day)
                    .param("quantity", -item.quantity())
                    .param("gross", gross)
                    .param("vat", vat)
                    .param("net", Money.cents(gross.subtract(vat)))
                    .param("note", note)
                    .update();
        }
    }
}
