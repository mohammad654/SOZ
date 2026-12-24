package nl.sozpublishing.api.shop.payment;

import java.math.BigDecimal;

/**
 * Paying, behind one interface (§5). Mollie is the real one; the test gateway is for this laptop.
 * Nothing in the shop knows which one it is talking to, and the status always comes from the
 * provider, never from a webhook's body.
 */
public interface PaymentGateway {

    /** The name stored on the payment row: "mollie" or "test". */
    String provider();

    Created create(Request request);

    /** Asks the provider what the state of this payment really is. */
    State status(String providerPaymentId);

    record Request(
            String orderNumber,
            BigDecimal amount,
            String currency,
            String description,
            String redirectUrl,
            String webhookUrl,
            String method,
            String language) {
    }

    record Created(String providerPaymentId, String checkoutUrl, String method) {
    }

    /**
     * The state as the provider sees it. {@code status} is one of OPEN, PENDING, PAID, FAILED,
     * CANCELLED, EXPIRED or REFUNDED, so the shop never has to read a provider's own words.
     */
    record State(
            String status,
            BigDecimal amount,
            String currency,
            String method,
            String failureReason) {

        public boolean isPaid() {
            return "PAID".equals(status);
        }

        public boolean isFinalFailure() {
            return "FAILED".equals(status) || "CANCELLED".equals(status) || "EXPIRED".equals(status);
        }
    }
}
