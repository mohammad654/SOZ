package nl.sozpublishing.api.shop;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Optional;

/** The payments of an order. One row per attempt, so a second try never overwrites the first. */
@Repository
public class PaymentRepository {

    private final JdbcClient db;

    public PaymentRepository(JdbcClient db) {
        this.db = db;
    }

    public long insert(long orderId, String provider, String providerPaymentId, BigDecimal amount,
                       String currency, String method, String checkoutUrl) {
        return db.sql("""
                        INSERT INTO payments (order_id, provider, provider_payment_id, status, amount,
                                              currency, method, checkout_url)
                        VALUES (:orderId, :provider, :providerPaymentId, 'OPEN', :amount,
                                :currency, :method, :checkoutUrl)
                        RETURNING id
                        """)
                .param("orderId", orderId)
                .param("provider", provider)
                .param("providerPaymentId", providerPaymentId)
                .param("amount", amount)
                .param("currency", currency)
                .param("method", method)
                .param("checkoutUrl", checkoutUrl)
                .query(Long.class)
                .single();
    }

    public Optional<PaymentRow> findByProviderId(String providerPaymentId) {
        return db.sql("""
                        SELECT id, order_id, provider, provider_payment_id, status, amount, currency,
                               method, checkout_url
                        FROM payments
                        WHERE provider_payment_id = :id
                        """)
                .param("id", providerPaymentId)
                .query(PaymentRow.class)
                .optional();
    }

    public Optional<PaymentRow> findNewestOf(long orderId) {
        return db.sql("""
                        SELECT id, order_id, provider, provider_payment_id, status, amount, currency,
                               method, checkout_url
                        FROM payments
                        WHERE order_id = :orderId
                        ORDER BY id DESC
                        LIMIT 1
                        """)
                .param("orderId", orderId)
                .query(PaymentRow.class)
                .optional();
    }

    public void updateStatus(long id, String status, String method, String failureReason) {
        db.sql("""
                UPDATE payments
                SET status = :status,
                    method = COALESCE(:method, method),
                    failure_reason = :reason,
                    paid_at = CASE WHEN :status = 'PAID' AND paid_at IS NULL THEN now() ELSE paid_at END,
                    updated_at = now()
                WHERE id = :id
                """)
                .param("status", status)
                .param("method", method)
                .param("reason", failureReason)
                .param("id", id)
                .update();
    }

    public record PaymentRow(
            long id,
            long orderId,
            String provider,
            String providerPaymentId,
            String status,
            BigDecimal amount,
            String currency,
            String method,
            String checkoutUrl) {
    }
}
