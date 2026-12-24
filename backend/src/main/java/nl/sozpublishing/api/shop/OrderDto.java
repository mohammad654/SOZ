package nl.sozpublishing.api.shop;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * An order or a quote as the visitor sees it (§12). It carries amounts, never the way they were
 * worked out, and no field that belongs to the office.
 */
public record OrderDto(
        String number,
        String token,
        String status,
        String email,
        String name,
        String phone,
        String addressLine1,
        String addressLine2,
        String postalCode,
        String city,
        String country,
        String language,
        String note,
        List<Line> lines,
        BigDecimal itemsTotal,
        BigDecimal discountAmount,
        String discountCode,
        BigDecimal shippingAmount,
        BigDecimal vatAmount,
        BigDecimal total,
        String currency,
        Instant quoteExpiresAt,
        Instant paymentDueAt,
        Instant createdAt,
        Instant paidAt,
        Instant shippedAt,
        Instant deliveredAt,
        String trackingCode,
        String carrier,
        boolean withdrawable,
        String checkoutUrl) {

    public record Line(
            String slug,
            String title,
            String language,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal vatRate,
            boolean fixedPrice,
            BigDecimal lineTotal,
            String coverUrl) {
    }
}
