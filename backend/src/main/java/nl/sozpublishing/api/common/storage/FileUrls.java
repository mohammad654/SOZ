package nl.sozpublishing.api.common.storage;

/** Where a stored file is served from. A private file is never reachable through this address. */
public final class FileUrls {

    private FileUrls() {
    }

    public static String publicFile(Long fileId) {
        return fileId == null ? null : "/api/v1/public/files/" + fileId;
    }

    public static String previewImage(String bookSlug, int page) {
        return "/api/v1/public/books/" + bookSlug + "/preview/" + page;
    }
}
