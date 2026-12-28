package nl.sozpublishing.api.content;

import nl.sozpublishing.api.common.text.LocalizedText;

import java.time.Instant;
import java.util.UUID;

/** A news item or an event as stored, with every text in all its languages. */
public record PostRow(
        long id,
        UUID publicId,
        String slug,
        String type,
        LocalizedText title,
        LocalizedText intro,
        LocalizedText body,
        Instant eventAt,
        Instant eventEndAt,
        String place,
        Long bookId,
        Long authorId,
        UUID imageFileId,
        String status,
        Instant publishedAt) {

    public boolean isEvent() {
        return eventAt != null;
    }

    public boolean isUpcoming() {
        Instant end = eventEndAt != null ? eventEndAt : eventAt;
        return end != null && end.isAfter(Instant.now());
    }
}
