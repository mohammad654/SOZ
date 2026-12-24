package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.config.TimeConfig;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import org.springframework.stereotype.Component;

import java.time.format.DateTimeFormatter;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The mails the shop sends, in the language the visitor ordered in. Everything goes through the
 * outbox table, so a failed mail is visible and can be tried again (§5).
 */
@Component
public class ShopMails {

    private static final DateTimeFormatter MOMENT =
            DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm").withZone(TimeConfig.DUTCH_ZONE);

    private final MailOutbox outbox;
    private final MailTexts texts;
    private final SozProperties properties;

    public ShopMails(MailOutbox outbox, MailTexts texts, SozProperties properties) {
        this.outbox = outbox;
        this.texts = texts;
        this.properties = properties;
    }

    public void quoteCreated(OrderRow order) {
        send(order.email(), "order-quote", order.language(), Map.of(
                "name", nameOf(order),
                "number", order.number(),
                "total", order.total().toPlainString(),
                "url", quoteUrl(order),
                "valid", MOMENT.format(order.quoteExpiresAt())));
    }

    public void orderPlaced(OrderRow order) {
        send(order.email(), "order-placed", order.language(), Map.of(
                "name", nameOf(order),
                "number", order.number(),
                "total", order.total().toPlainString(),
                "url", orderUrl(order),
                "minutes", String.valueOf(properties.shop().paymentTimeoutMinutes())));
    }

    public void orderPaid(OrderRow order, List<OrderItemRow> items) {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("name", nameOf(order));
        params.put("number", order.number());
        params.put("total", order.total().toPlainString());
        params.put("url", orderUrl(order));
        params.put("books", lines(items));
        send(order.email(), "order-paid", order.language(), params);
        send(properties.mail().to(), "order-notice", properties.site().defaultLanguage(), Map.of(
                "number", order.number(),
                "email", order.email(),
                "total", order.total().toPlainString(),
                "books", lines(items)));
    }

    public void orderCancelled(OrderRow order) {
        send(order.email(), "order-cancelled", order.language(), Map.of(
                "name", nameOf(order),
                "number", order.number()));
    }

    /** A refund that staff booked; the money goes back the way it came. */
    public void orderRefunded(OrderRow order) {
        send(order.email(), "order-refunded", order.language(), Map.of(
                "name", nameOf(order),
                "number", order.number(),
                "total", order.total().toPlainString()));
    }

    /** The shipping message, with the tracking code when the carrier gave one. */
    public void orderShipped(OrderRow order) {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("name", nameOf(order));
        params.put("number", order.number());
        params.put("carrier", order.carrier() == null ? "-" : order.carrier());
        params.put("code", order.trackingCode() == null ? "-" : order.trackingCode());
        params.put("url", orderUrl(order));
        send(order.email(), "order-shipped", order.language(), params);
    }

    public void withdrawalConfirmed(OrderRow order, Instant moment) {
        send(order.email(), "withdrawal", order.language(), Map.of(
                "name", nameOf(order),
                "number", order.number(),
                "moment", MOMENT.format(moment)));
        send(properties.mail().to(), "withdrawal-notice", properties.site().defaultLanguage(), Map.of(
                "number", order.number(),
                "email", order.email(),
                "moment", MOMENT.format(moment)));
    }

    private void send(String to, String template, String language, Map<String, String> params) {
        MailTexts.MailContent content = texts.render(template, language, params);
        outbox.queue(to, content.subject(), content.body(), null, language, template);
    }

    private String quoteUrl(OrderRow order) {
        return properties.site().baseUrlWithoutSlash() + "/" + order.language() + "/quote/" + order.token();
    }

    private String orderUrl(OrderRow order) {
        return properties.site().baseUrlWithoutSlash() + "/" + order.language() + "/order/" + order.token();
    }

    private static String nameOf(OrderRow order) {
        String name = order.fullName();
        return name.isBlank() ? order.email() : name;
    }

    private static String lines(List<OrderItemRow> items) {
        StringBuilder text = new StringBuilder();
        for (OrderItemRow item : items) {
            text.append("- ").append(item.quantity()).append(" x ").append(item.title())
                    .append(" — ").append(item.lineTotal().toPlainString()).append('\n');
        }
        return text.toString();
    }
}
