package nl.sozpublishing.api.common.storage;

import java.time.Instant;
import java.util.UUID;

/**
 * One uploaded file. The bytes live outside the web folder, under a random name, and only the
 * public uuid ever leaves the server (§11).
 */
public record StoredFile(
        long id,
        UUID publicId,
        String storageName,
        String originalName,
        String contentType,
        long sizeBytes,
        FileVisibility visibility,
        Long uploadedBy,
        Instant createdAt) {
}
