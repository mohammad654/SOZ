package nl.sozpublishing.api.shop.payment;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The gateway for work on this laptop (guardrail 4). It takes no money: it hands out a local page
 * where the developer presses "paid", "failed" or "cancelled", and the shop then asks this gateway
 * for the status exactly as it would ask Mollie.
 *
 * <p>It is not a bean in production: the profile keeps it out, and the startup check refuses a
 * production run that still points at it.
 */
@Component
@Profile("!prod")
public class TestGateway implements PaymentGateway {

    private final Map<String, Payment> payments = new ConcurrentHashMap<>();
    private final SozProperties properties;

    public TestGateway(SozProperties properties) {
        this.properties = properties;
    }

    @Override
    public String provider() {
        return "test";
    }

    @Override
    public Created create(Request request) {
        String id = "test_" + UUID.randomUUID().toString().replace("-", "");
        payments.put(id, new Payment("OPEN", request.amount(), request.currency(),
                request.method() == null ? "ideal" : request.method()));
        String checkout = properties.site().baseUrlWithoutSlash()
                + "/" + request.language() + "/test-payment/" + id;
        return new Created(id, checkout, request.method());
    }

    @Override
    public State status(String providerPaymentId) {
        Payment payment = payments.get(providerPaymentId);
        if (payment == null) {
            return new State("EXPIRED", null, null, null, "unknown test payment");
        }
        return new State(payment.status(), payment.amount(), payment.currency(), payment.method(),
                "FAILED".equals(payment.status()) ? "test gateway: marked as failed" : null);
    }

    /** What the local test page does. Any other value is refused, so the states stay the real ones. */
    public void decide(String providerPaymentId, String outcome) {
        Payment payment = payments.get(providerPaymentId);
        if (payment == null) {
            throw ApiException.notFound();
        }
        String status = switch (outcome == null ? "" : outcome.toLowerCase()) {
            case "paid" -> "PAID";
            case "failed" -> "FAILED";
            case "cancelled" -> "CANCELLED";
            default -> throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED,
                    "outcome must be paid, failed or cancelled");
        };
        payments.put(providerPaymentId, new Payment(status, payment.amount(), payment.currency(),
                payment.method()));
    }

    public boolean knows(String providerPaymentId) {
        return payments.containsKey(providerPaymentId);
    }

    private record Payment(String status, BigDecimal amount, String currency, String method) {
    }
}
