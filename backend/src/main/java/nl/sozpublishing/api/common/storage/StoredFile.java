package nl.sozpublishing.api.common.storage;

import java.time.Instant;

/** One uploaded file. The bytes live outside the web folder, under a random name. */
public record StoredFile(
        long id,
        String storageName,
        String originalName,
        String contentType,
        long sizeBytes,
        FileVisibility visibility,
        Long uploadedBy,
        Instant createdAt) {
}
