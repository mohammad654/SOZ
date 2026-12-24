package nl.sozpublishing.api.shop;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/** Turns the database rows of an order into what the shop pages show. */
@Component
public class OrderMapper {

    /** The law gives fourteen days after delivery; before delivery withdrawal is always possible. */
    private static final Duration WITHDRAWAL_PERIOD = Duration.ofDays(14);

    public OrderDto toDto(OrderRow order, List<OrderItemRow> items, String checkoutUrl) {
        return new OrderDto(
                order.number(),
                order.token(),
                order.status(),
                order.email(),
                order.fullName(),
                order.phone(),
                order.addressLine1(),
                order.addressLine2(),
                order.postalCode(),
                order.city(),
                order.country(),
                order.language(),
                order.note(),
                items.stream().map(this::toLine).toList(),
                order.itemsTotal(),
                order.discountAmount(),
                order.discountCode(),
                order.shippingAmount(),
                order.vatAmount(),
                order.total(),
                order.currency(),
                order.quoteExpiresAt(),
                order.paymentDueAt(),
                order.createdAt(),
                order.paidAt(),
                order.shippedAt(),
                order.deliveredAt(),
                order.trackingCode(),
                order.carrier(),
                withdrawable(order, Instant.now()),
                checkoutUrl);
    }

    /** A quote priced a moment ago, before anything is saved. */
    public OrderDto toQuoteDto(PricedOrder priced, String email, String language) {
        return new OrderDto(
                null,
                null,
                "QUOTE",
                email,
                null, null, null, null, null, null,
                priced.country(),
                language,
                null,
                priced.lines().stream()
                        .map(line -> new OrderDto.Line(line.slug(), line.title(), line.language(),
                                line.quantity(), line.unitPrice(), line.vatRate(), line.fixedPrice(),
                                line.lineTotal(), line.coverUrl()))
                        .toList(),
                priced.itemsTotal(),
                priced.discountAmount(),
                priced.discountCode(),
                priced.shippingAmount(),
                priced.vatAmount(),
                priced.total(),
                "EUR",
                null, null, null, null, null, null, null, null,
                false,
                null);
    }

    private OrderDto.Line toLine(OrderItemRow item) {
        return new OrderDto.Line(
                item.slug(),
                item.title(),
                item.language(),
                item.quantity(),
                item.unitPrice(),
                item.vatRate(),
                item.fixedPrice(),
                item.lineTotal(),
                item.coverUrl());
    }

    private boolean withdrawable(OrderRow order, Instant now) {
        if (!order.isPaid() || order.refundedAt() != null || order.cancelledAt() != null) {
            return false;
        }
        if (order.deliveredAt() == null) {
            return true;
        }
        return order.deliveredAt().plus(WITHDRAWAL_PERIOD).isAfter(now);
    }
}
