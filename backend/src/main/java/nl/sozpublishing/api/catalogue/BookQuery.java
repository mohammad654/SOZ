package nl.sozpublishing.api.catalogue;

import java.math.BigDecimal;

/** The filters of the catalogue (R4.2). Everything is optional. */
public record BookQuery(
        String normalisedSearch,
        String language,
        String genreSlug,
        String authorSlug,
        String status,
        /** PAPERBACK or HARDCOVER, as the catalogue spells a binding. */
        String binding,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        boolean publishedOnly,
        boolean orderableOnly) {

    public static BookQuery publicCatalogue(String search, String language, String genre, String author,
                                            String binding, BigDecimal minPrice, BigDecimal maxPrice) {
        return new BookQuery(SearchText.normalise(search), language, genre, author, null, binding,
                minPrice, maxPrice, true, false);
    }

    public static BookQuery store(String search, String language, String genre, String binding,
                                  BigDecimal minPrice, BigDecimal maxPrice) {
        return new BookQuery(SearchText.normalise(search), language, genre, null, null, binding,
                minPrice, maxPrice, true, true);
    }

    /** A binding from the fixed list of the catalogue, or nothing at all. */
    public static String binding(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String wanted = value.trim().toUpperCase(java.util.Locale.ROOT);
        return "PAPERBACK".equals(wanted) || "HARDCOVER".equals(wanted) ? wanted : null;
    }

    public static BookQuery admin(String search, String language, String genre, String status) {
        return new BookQuery(SearchText.normalise(search), language, genre, null, status, null,
                null, null, false, false);
    }
}
