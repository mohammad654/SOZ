package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.text.LocalizedText;

import java.util.UUID;

/**
 * One approved review, with the book it is about. The home page shows the newest of these, so a
 * visitor reads a real reader before anything else is claimed on their behalf.
 */
public record ReviewVoiceRow(
        UUID id,
        int rating,
        String title,
        String body,
        String reader,
        String date,
        String bookSlug,
        LocalizedText bookTitle,
        boolean rtl,
        UUID coverFileId) {
}
