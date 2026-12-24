package nl.sozpublishing.api.shop;

import java.math.BigDecimal;
import java.time.Instant;

/** An order as it stands in the database, whatever step it is at. */
public record OrderRow(
        long id,
        String number,
        String token,
        String status,
        Long userId,
        String email,
        String firstName,
        String lastName,
        String phone,
        String addressLine1,
        String addressLine2,
        String postalCode,
        String city,
        String country,
        String language,
        String note,
        BigDecimal itemsTotal,
        BigDecimal shippingAmount,
        BigDecimal discountAmount,
        BigDecimal vatAmount,
        BigDecimal total,
        String currency,
        String discountCode,
        Instant quoteExpiresAt,
        Instant paymentDueAt,
        String trackingCode,
        String carrier,
        Instant createdAt,
        Instant paidAt,
        Instant shippedAt,
        Instant deliveredAt,
        Instant cancelledAt,
        Instant refundedAt,
        Instant stockReturnedAt) {

    public boolean isQuote() {
        return "QUOTE".equals(status);
    }

    public boolean isPaid() {
        return paidAt != null;
    }

    /** A quote only holds until its own date (R5.4); after that the visitor asks for a new one. */
    public boolean quoteStillValid(Instant now) {
        return quoteExpiresAt != null && quoteExpiresAt.isAfter(now);
    }

    public String fullName() {
        String first = firstName == null ? "" : firstName.trim();
        String last = lastName == null ? "" : lastName.trim();
        return (first + " " + last).trim();
    }
}
