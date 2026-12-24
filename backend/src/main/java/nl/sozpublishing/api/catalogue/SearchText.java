package nl.sozpublishing.api.catalogue;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Search ignores case and accents and works for Arabic as well (Phase 6). The same
 * normalisation is used when a book is saved and when a visitor searches, so the two always
 * agree: "Deriyê" finds "deriye", and "مدينه" finds "مدينة".
 */
public final class SearchText {

    private static final char[] ARABIC_DIACRITICS = {
            '\u064B', '\u064C', '\u064D', '\u064E', '\u064F', '\u0650', '\u0651', '\u0652',
            '\u0653', '\u0654', '\u0655', '\u0670', '\u0640'};

    private SearchText() {
    }

    /** What is stored in books.search_text and what a search term is turned into. */
    public static String normalise(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String text = value.toLowerCase(Locale.ROOT);
        text = normaliseArabic(text);
        text = Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        text = text.replaceAll("[^\\p{L}\\p{Nd} ]", " ");
        return text.replaceAll("\\s+", " ").trim();
    }

    private static String normaliseArabic(String value) {
        StringBuilder result = new StringBuilder(value.length());
        for (char character : value.toCharArray()) {
            if (isArabicDiacritic(character)) {
                continue;
            }
            result.append(switch (character) {
                case '\u0622', '\u0623', '\u0625', '\u0671' -> '\u0627';
                case '\u0649' -> '\u064A';
                case '\u0629' -> '\u0647';
                case '\u06A9' -> '\u0643';
                case '\u06CC' -> '\u064A';
                default -> character;
            });
        }
        return result.toString();
    }

    private static boolean isArabicDiacritic(char character) {
        for (char diacritic : ARABIC_DIACRITICS) {
            if (character == diacritic) {
                return true;
            }
        }
        return false;
    }

    /** The text that is written to books.search_text when a book is saved. */
    public static String forBook(String titles, String authors, String isbn, String subtitle) {
        return normalise(String.join(" ",
                titles == null ? "" : titles,
                subtitle == null ? "" : subtitle,
                authors == null ? "" : authors,
                isbn == null ? "" : isbn));
    }
}
