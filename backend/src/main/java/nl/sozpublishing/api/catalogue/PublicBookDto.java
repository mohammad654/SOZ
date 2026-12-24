package nl.sozpublishing.api.catalogue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** What the public site is told about a book. Costs, stock numbers and drafts stay inside. */
public final class PublicBookDto {

    private PublicBookDto() {
    }

    public record AuthorRef(String slug, String name) {
    }

    public record GenreRef(String slug, String name) {
    }

    public record Summary(
            long id,
            String slug,
            String language,
            String title,
            /** The language the title is really shown in, so the browser can set lang and dir. */
            String titleLanguage,
            List<AuthorRef> authors,
            String coverUrl,
            BigDecimal price,
            BigDecimal salePrice,
            String availability,
            boolean featured,
            LocalDate publishedOn) {
    }

    public record Detail(
            long id,
            String slug,
            String language,
            String title,
            String titleLanguage,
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
            List<Integer> previewPages,
            Rating rating,
            List<Review> reviews) {
    }

    public record Rating(BigDecimal average, int count) {
    }

    public record Review(long id, int rating, String title, String body, String reader, String date) {
    }
}
