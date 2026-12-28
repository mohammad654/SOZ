package nl.sozpublishing.api.common.storage;

import java.util.UUID;

/**
 * Where a stored file is served from. A private file is never reachable through this address,
 * and the address carries the file's public uuid, so no one can count up to the next file (§11).
 */
public final class FileUrls {

    private FileUrls() {
    }

    public static String publicFile(UUID fileId) {
        return fileId == null ? null : "/api/v1/public/files/" + fileId;
    }

    public static String previewImage(String bookSlug, int page) {
        return "/api/v1/public/books/" + bookSlug + "/preview/" + page;
    }
}
