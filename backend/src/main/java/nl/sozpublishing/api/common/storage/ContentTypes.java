package nl.sozpublishing.api.common.storage;

import java.util.Set;

/**
 * The type of a file is decided by its first bytes, never by its name or by the type the browser
 * claims. A script called {@code cover.pdf} is refused here.
 */
public final class ContentTypes {

    public static final Set<String> IMAGES = Set.of("image/jpeg", "image/png", "image/webp");
    public static final Set<String> MANUSCRIPTS = Set.of("application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.oasis.opendocument.text");
    public static final Set<String> DOCUMENTS = Set.of("application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.oasis.opendocument.text",
            "image/jpeg", "image/png", "image/webp");
    public static final Set<String> PDF_ONLY = Set.of("application/pdf");

    private ContentTypes() {
    }

    /**
     * @param head the first bytes of the file, at least 64 when the file is that long
     * @param declaredName the name the browser sent, used only to tell DOCX from ODT
     * @return the type the bytes really are, or null when it is not a type we accept
     */
    public static String sniff(byte[] head, String declaredName) {
        if (head.length >= 4 && head[0] == '%' && head[1] == 'P' && head[2] == 'D' && head[3] == 'F') {
            return "application/pdf";
        }
        if (head.length >= 3 && (head[0] & 0xFF) == 0xFF && (head[1] & 0xFF) == 0xD8 && (head[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (head.length >= 8 && (head[0] & 0xFF) == 0x89 && head[1] == 'P' && head[2] == 'N' && head[3] == 'G') {
            return "image/png";
        }
        if (head.length >= 12 && head[0] == 'R' && head[1] == 'I' && head[2] == 'F' && head[3] == 'F'
                && head[8] == 'W' && head[9] == 'E' && head[10] == 'B' && head[11] == 'P') {
            return "image/webp";
        }
        if (head.length >= 8 && (head[0] & 0xFF) == 0xD0 && (head[1] & 0xFF) == 0xCF
                && (head[2] & 0xFF) == 0x11 && (head[3] & 0xFF) == 0xE0) {
            return "application/msword";
        }
        if (head.length >= 4 && head[0] == 'P' && head[1] == 'K' && (head[2] == 3 || head[2] == 5 || head[2] == 7)) {
            String name = declaredName == null ? "" : declaredName.toLowerCase();
            if (name.endsWith(".odt")) {
                return "application/vnd.oasis.opendocument.text";
            }
            if (name.endsWith(".docx")) {
                return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            }
            return null;
        }
        return null;
    }

    public static String extensionFor(String contentType) {
        return switch (contentType) {
            case "application/pdf" -> ".pdf";
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "application/msword" -> ".doc";
            case "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> ".docx";
            case "application/vnd.oasis.opendocument.text" -> ".odt";
            default -> ".bin";
        };
    }
}
