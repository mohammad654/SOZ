package nl.sozpublishing.api.shop.payment;

import nl.sozpublishing.api.common.config.SozProperties;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

/**
 * Chooses the gateway the configuration asks for. In production the test gateway is not even a
 * bean, so a wrong setting there cannot quietly stop taking real payments: the startup check
 * refuses to start at all.
 */
@Component
public class PaymentGateways {

    private final SozProperties properties;
    private final MollieGateway mollie;
    private final ObjectProvider<TestGateway> testGateway;

    public PaymentGateways(SozProperties properties, MollieGateway mollie,
                           ObjectProvider<TestGateway> testGateway) {
        this.properties = properties;
        this.mollie = mollie;
        this.testGateway = testGateway;
    }

    public PaymentGateway current() {
        if (properties.payments().isTestGateway()) {
            TestGateway local = testGateway.getIfAvailable();
            if (local != null) {
                return local;
            }
        }
        return mollie;
    }

    /** The gateway a saved payment belongs to, so an old payment is read by the right one. */
    public PaymentGateway of(String provider) {
        if ("test".equals(provider)) {
            TestGateway local = testGateway.getIfAvailable();
            if (local != null) {
                return local;
            }
        }
        return mollie;
    }
}
