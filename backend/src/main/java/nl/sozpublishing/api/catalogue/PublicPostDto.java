package nl.sozpublishing.api.catalogue;

import java.time.Instant;

/** A news item or an event, as the public site shows it (R4.6). */
public final class PublicPostDto {

    private PublicPostDto() {
    }

    public record Summary(
            String slug,
            String type,
            String title,
            String titleLanguage,
            String intro,
            Instant eventAt,
            Instant eventEndAt,
            String place,
            String imageUrl,
            Instant publishedAt,
            boolean upcoming) {
    }

    public record Detail(
            String slug,
            String type,
            String title,
            String titleLanguage,
            String intro,
            String body,
            Instant eventAt,
            Instant eventEndAt,
            String place,
            String imageUrl,
            Instant publishedAt,
            boolean upcoming,
            PublicBookDto.Summary book,
            PublicAuthorDto.Summary author) {
    }
}
