package nl.sozpublishing.api.marketing;

import nl.sozpublishing.api.admin.AdminDtos;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** What the newsletter pages and the admin screens read back. */
public final class MarketingDtos {

    private MarketingDtos() {
    }

    /** The state of one address, as the confirm and unsubscribe pages show it. */
    public record Subscription(
            String email,
            String language,
            boolean confirmed,
            boolean unsubscribed,
            boolean wantsBooks,
            boolean wantsEvents,
            boolean wantsOffers) {
    }

    public record CampaignRow(
            UUID id,
            AdminDtos.TextInLanguages subject,
            String interest,
            String status,
            Instant sentAt,
            int sentCount,
            Instant createdAt) {
    }

    public record CampaignDetail(
            UUID id,
            AdminDtos.TextInLanguages subject,
            AdminDtos.TextInLanguages body,
            String interest,
            String status,
            Instant sentAt,
            int sentCount,
            Instant createdAt,
            int audience) {

        /** How many readers it would reach is counted apart from the campaign itself. */
        public CampaignDetail withAudience(int readers) {
            return new CampaignDetail(id, subject, body, interest, status, sentAt, sentCount,
                    createdAt, readers);
        }
    }

    /** One mail that keeps failing, with the error in plain words for the admin. */
    public record MailRow(
            UUID id,
            String toAddress,
            String subject,
            String template,
            String language,
            int attempts,
            String lastError,
            Instant createdAt) {
    }

    public record MailQueue(int waiting, int stuck, int sent, List<MailRow> failed) {
    }
}
