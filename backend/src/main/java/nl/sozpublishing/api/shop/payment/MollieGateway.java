package nl.sozpublishing.api.shop.payment;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Mollie, for iDEAL, Wero, card and PayPal (D-15). The key never appears in a log: only the
 * payment id and the status do. The answer of the API is the truth about a payment; a webhook only
 * says that something changed.
 */
@Component
public class MollieGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(MollieGateway.class);

    private final SozProperties properties;
    private final RestClient client;

    public MollieGateway(SozProperties properties, RestClient.Builder builder) {
        this.properties = properties;
        this.client = builder.baseUrl(properties.payments().mollieBaseUrl()).build();
    }

    @Override
    public String provider() {
        return "mollie";
    }

    @Override
    public Created create(Request request) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("amount", Map.of("currency", request.currency(), "value", request.amount().toPlainString()));
        body.put("description", request.description());
        body.put("redirectUrl", request.redirectUrl());
        body.put("webhookUrl", request.webhookUrl());
        body.put("metadata", Map.of("orderNumber", request.orderNumber()));
        body.put("locale", locale(request.language()));
        if (request.method() != null && !request.method().isBlank()) {
            body.put("method", request.method());
        }

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> answer = client.post()
                    .uri("/payments")
                    .header("Authorization", "Bearer " + apiKey())
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            if (answer == null || answer.get("id") == null) {
                throw ApiException.badRequest(ErrorCodes.PAYMENT_FAILED, "Mollie gave no payment id");
            }
            return new Created(
                    String.valueOf(answer.get("id")),
                    checkoutUrl(answer),
                    answer.get("method") == null ? request.method() : String.valueOf(answer.get("method")));
        } catch (RestClientException e) {
            log.warn("Mollie refused to create a payment for order {}", request.orderNumber());
            throw ApiException.badRequest(ErrorCodes.PAYMENT_FAILED, "Mollie refused the payment");
        }
    }

    @Override
    public State status(String providerPaymentId) {
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> answer = client.get()
                    .uri("/payments/{id}", providerPaymentId)
                    .header("Authorization", "Bearer " + apiKey())
                    .retrieve()
                    .body(Map.class);
            if (answer == null) {
                throw ApiException.badRequest(ErrorCodes.PAYMENT_FAILED, "Mollie gave no answer");
            }
            Object amountNode = answer.get("amount");
            BigDecimal amount = null;
            String currency = null;
            if (amountNode instanceof Map<?, ?> amountMap) {
                Object value = amountMap.get("value");
                amount = value == null ? null : new BigDecimal(String.valueOf(value));
                currency = amountMap.get("currency") == null ? null : String.valueOf(amountMap.get("currency"));
            }
            return new State(
                    translate(String.valueOf(answer.get("status"))),
                    amount,
                    currency,
                    answer.get("method") == null ? null : String.valueOf(answer.get("method")),
                    answer.get("failureMessage") == null ? null : String.valueOf(answer.get("failureMessage")));
        } catch (RestClientException e) {
            log.warn("Mollie did not answer about payment {}", providerPaymentId);
            throw ApiException.badRequest(ErrorCodes.PAYMENT_FAILED, "Mollie did not answer");
        }
    }

    private String apiKey() {
        String key = properties.payments().mollieApiKey();
        if (key == null || key.isBlank()) {
            throw ApiException.badRequest(ErrorCodes.PAYMENT_FAILED, "No Mollie key is configured");
        }
        return key;
    }

    private static String checkoutUrl(Map<String, Object> answer) {
        if (answer.get("_links") instanceof Map<?, ?> links
                && links.get("checkout") instanceof Map<?, ?> checkout
                && checkout.get("href") != null) {
            return String.valueOf(checkout.get("href"));
        }
        throw ApiException.badRequest(ErrorCodes.PAYMENT_FAILED, "Mollie gave no checkout address");
    }

    /** Mollie's words, in ours. Anything unknown counts as open, never as paid. */
    private static String translate(String mollieStatus) {
        return switch (mollieStatus == null ? "" : mollieStatus) {
            case "paid" -> "PAID";
            case "pending", "authorized" -> "PENDING";
            case "failed" -> "FAILED";
            case "canceled" -> "CANCELLED";
            case "expired" -> "EXPIRED";
            default -> "OPEN";
        };
    }

    private static String locale(String language) {
        return switch (language == null ? "nl" : language) {
            case "en" -> "en_GB";
            case "ar" -> "ar_MA";
            default -> "nl_NL";
        };
    }
}
