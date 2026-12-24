package nl.sozpublishing.api.common.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * The prod profile refuses to start without the values it needs. Everything is checked at once, so
 * the operator sees the whole list instead of one missing value at a time.
 */
@Component
@Profile("prod")
public class ProductionStartupCheck {

    private static final Logger log = LoggerFactory.getLogger(ProductionStartupCheck.class);

    private final SozProperties properties;

    public ProductionStartupCheck(SozProperties properties) {
        this.properties = properties;
        List<String> missing = new ArrayList<>();

        if (!properties.site().baseUrl().startsWith("https://")) {
            missing.add("SOZ_SITE_BASE_URL must be an https address in production");
        }
        if (properties.payments().isTestGateway()) {
            missing.add("SOZ_PAYMENTS_PROVIDER must be 'mollie' in production; the test gateway is never allowed there");
        }
        if ("mollie".equalsIgnoreCase(properties.payments().provider())) {
            if (properties.payments().mollieApiKey().isBlank()) {
                missing.add("SOZ_PAYMENTS_MOLLIE_API_KEY is missing");
            } else if (properties.payments().mollieApiKey().startsWith("test_")) {
                missing.add("SOZ_PAYMENTS_MOLLIE_API_KEY is a test key; production needs a live key");
            }
            if (properties.payments().webhookUrl().isBlank()) {
                missing.add("SOZ_PAYMENTS_WEBHOOK_URL is missing; Mollie cannot report a payment without it");
            }
        }
        if (properties.demoData()) {
            missing.add("SOZ_DEMO_DATA must be false in production (D-14)");
        }
        if (properties.mail().enabled() && properties.mail().from().isBlank()) {
            missing.add("SOZ_MAIL_FROM is missing");
        }
        if (properties.site().corsOrigins().stream().anyMatch(o -> o.contains("localhost"))) {
            missing.add("SOZ_CORS_ORIGINS still contains localhost");
        }

        if (!missing.isEmpty()) {
            throw new IllegalStateException("The production profile cannot start:\n  - "
                    + String.join("\n  - ", missing));
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    public void reportConfiguration() {
        log.info("Soz API started in production for {} with payment provider {}",
                properties.site().baseUrlWithoutSlash(), properties.payments().provider());
    }
}
