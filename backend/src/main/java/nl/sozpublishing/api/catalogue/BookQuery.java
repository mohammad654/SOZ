package nl.sozpublishing.api.catalogue;

/** The filters of the catalogue (R4.2). Everything is optional. */
public record BookQuery(
        String normalisedSearch,
        String language,
        String genreSlug,
        String authorSlug,
        String status,
        boolean publishedOnly,
        boolean orderableOnly) {

    public static BookQuery publicCatalogue(String search, String language, String genre, String author) {
        return new BookQuery(SearchText.normalise(search), language, genre, author, null, true, false);
    }

    public static BookQuery store(String search, String language, String genre) {
        return new BookQuery(SearchText.normalise(search), language, genre, null, null, true, true);
    }

    public static BookQuery admin(String search, String language, String genre, String status) {
        return new BookQuery(SearchText.normalise(search), language, genre, null, status, false, false);
    }
}
