package nl.sozpublishing.api.account;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What the reader portal shows (R6.2). No field here belongs to the office. */
public final class AccountDtos {

    private AccountDtos() {
    }

    public record Profile(
            String email,
            String role,
            String firstName,
            String lastName,
            String phone,
            String addressLine1,
            String addressLine2,
            String postalCode,
            String city,
            String country,
            String locale,
            boolean emailVerified,
            Instant memberSince,
            MailChoices mail) {
    }

    public record MailChoices(
            boolean subscribed,
            boolean wantsBooks,
            boolean wantsEvents,
            boolean wantsOffers,
            boolean marketingConsent,
            Instant consentAt) {
    }

    public record OrderSummary(
            String number,
            String token,
            String status,
            BigDecimal total,
            Instant createdAt,
            Instant paidAt,
            Instant shippedAt,
            Instant deliveredAt,
            String trackingCode,
            String carrier,
            int copies) {
    }

    public record FavouriteBook(
            UUID bookId,
            String slug,
            String title,
            String titleLanguage,
            String authors,
            String coverUrl,
            BigDecimal price,
            BigDecimal salePrice,
            String availability,
            Instant addedAt) {
    }

    public record Offer(
            String kind,
            String code,
            BigDecimal percentage,
            LocalDate endsOn,
            String bookSlug,
            String bookTitle,
            BigDecimal price,
            BigDecimal salePrice) {
    }

    public record MyReview(
            UUID id,
            String bookSlug,
            String bookTitle,
            int rating,
            String title,
            String body,
            String status,
            Instant createdAt) {
    }

    public record Invitation(
            String slug,
            String title,
            String titleLanguage,
            String intro,
            String place,
            Instant eventAt,
            Instant eventEndAt,
            String type) {
    }

    public record Overview(
            String name,
            int openOrders,
            int paidOrders,
            int favourites,
            int reviews,
            OrderSummary latestOrder,
            List<Invitation> nextEvents) {
    }
}
