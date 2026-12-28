package nl.sozpublishing.api.catalogue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What the public site is told about a book. Costs, stock numbers and drafts stay inside. */
public final class PublicBookDto {

    private PublicBookDto() {
    }

    public record AuthorRef(String slug, String name, String nameLatin) {
    }

    /**
     * One picture of a book: its kind, where it is served, the two smaller versions beside it
     * (null when the picture was already that small) and what it shows.
     */
    public record Image(String kind, String url, String smallUrl, String mediumUrl, String alt) {
    }

    /** The two rows under a book: more by the same writer, and books like this one. */
    public record Related(List<Summary> byAuthor, List<Summary> similar) {
    }

    public record GenreRef(String slug, String name) {
    }

    public record Summary(
            UUID id,
            String slug,
            String language,
            String title,
            /** The language the title is really shown in, so the browser can set lang and dir. */
            String titleLanguage,
            List<AuthorRef> authors,
            String coverUrl,
            String coverAlt,
            /** The book as a printed object; a card fades to it under the mouse. */
            String mockupUrl,
            BigDecimal price,
            BigDecimal salePrice,
            String availability,
            boolean featured,
            boolean isNew,
            /** The title and the writer of this book are written right to left. */
            boolean rtl,
            LocalDate publishedOn) {
    }

    public record Detail(
            UUID id,
            String slug,
            /** The number this book is kept by in the catalogue. */
            String sku,
            String language,
            String title,
            String titleLanguage,
            String titleLatin,
            String subtitle,
            String summaryShort,
            String summaryLong,
            String metaDescription,
            List<AuthorRef> authors,
            List<GenreRef> genres,
            Integer pages,
            String format,
            String binding,
            String isbn,
            LocalDate publishedOn,
            BigDecimal price,
            BigDecimal salePrice,
            BigDecimal vatRate,
            boolean fixedPrice,
            String availability,
            boolean orderable,
            String coverUrl,
            String coverAlt,
            List<Image> images,
            boolean rtl,
            String publisher,
            String edition,
            String ageGroup,
            List<String> tags,
            /** Width by height, as it is printed on the back cover. */
            String size,
            int weightGrams,
            String shippingInfo,
            /** How many copies are on the shelf, so a reader sees what is left. */
            int stock,
            /** Demo figures of the demo catalogue; null when the book is not demo data. */
            BigDecimal demoRating,
            Integer demoReviewsCount,
            List<Integer> previewPages,
            Rating rating,
            List<Review> reviews) {
    }

    public record Rating(BigDecimal average, int count) {
    }

    public record Review(UUID id, int rating, String title, String body, String reader, String date) {
    }

    /** A review as the home page shows it: the words, the reader, and the book they are about. */
    public record Voice(
            UUID id,
            int rating,
            String title,
            String body,
            String reader,
            String date,
            String bookSlug,
            String bookTitle,
            /** The language the title is really shown in, so the browser can set lang and dir. */
            String bookTitleLanguage,
            boolean rtl,
            String coverUrl) {
    }
}
