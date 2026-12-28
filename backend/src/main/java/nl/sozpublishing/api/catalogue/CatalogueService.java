package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.storage.FileUrls;
import nl.sozpublishing.api.content.PostRepository;
import nl.sozpublishing.api.content.PostRow;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The catalogue as the public site sees it: books, authors and genres, each text already in the
 * language that was asked for, with the fallback of §8 when a translation is missing.
 */
@Service
@Transactional(readOnly = true)
public class CatalogueService {

    /** How many books stand under a book page, in each of the two rows. */
    private static final int RELATED = 6;

    private final BookRepository books;
    private final AuthorRepository authors;
    private final GenreRepository genres;
    private final ReviewRepository reviews;
    private final PostRepository posts;

    public CatalogueService(BookRepository books, AuthorRepository authors, GenreRepository genres,
                            ReviewRepository reviews, PostRepository posts) {
        this.books = books;
        this.authors = authors;
        this.genres = genres;
        this.reviews = reviews;
        this.posts = posts;
    }

    public PagedResult<PublicBookDto.Summary> findBooks(BookQuery query, PageQuery paging, String language) {
        List<BookRow> rows = books.search(query, paging);
        long total = books.count(query);
        return PagedResult.of(toSummaries(rows, language), paging, total);
    }

    public PublicBookDto.Detail findBook(String slug, String language) {
        BookRow row = books.findBySlug(slug, true).orElseThrow(ApiException::notFound);
        List<PublicBookDto.AuthorRef> bookAuthors =
                books.authorsOf(List.of(row.id())).getOrDefault(row.id(), List.of());
        return new PublicBookDto.Detail(
                row.publicId(),
                row.slug(),
                row.sku(),
                row.language(),
                row.title().in(language),
                row.title().languageUsedFor(language),
                row.titleLatin(),
                row.subtitle().in(language),
                row.summaryShort().in(language),
                row.summaryLong().in(language),
                metaDescription(row, language),
                bookAuthors,
                books.genresOf(row.id(), language),
                row.pages(),
                row.format(),
                row.binding(),
                row.isbn(),
                row.publishedOn(),
                row.price(),
                row.salePrice(),
                row.vatRate(),
                row.fixedPrice(),
                row.availability(),
                row.isOrderable(),
                FileUrls.publicFile(row.coverFileId()),
                row.coverAltText(),
                books.imagesOf(row.id()),
                row.rtl(),
                row.publisher(),
                row.edition(),
                row.ageGroup(),
                row.tags(),
                row.size(),
                row.weightGrams(),
                row.shippingInfo(),
                row.stock(),
                row.demoRating(),
                row.demoReviewsCount(),
                books.previewPagesOf(row.id()),
                reviews.ratingOf(row.id()),
                reviews.approvedFor(row.id(), 20));
    }

    public PagedResult<PublicAuthorDto.Summary> findAuthors(String search, PageQuery paging, String language) {
        List<AuthorRow> rows = authors.findPublished(search, paging.size(), paging.offset());
        Map<Long, Integer> counts = authors.publishedBookCounts(rows.stream().map(AuthorRow::id).toList());
        List<PublicAuthorDto.Summary> items = rows.stream()
                .map(row -> new PublicAuthorDto.Summary(
                        row.slug(),
                        row.name(),
                        FileUrls.publicFile(row.photoFileId()),
                        shorten(row.bio().in(language), 220),
                        counts.getOrDefault(row.id(), 0)))
                .toList();
        return PagedResult.of(items, paging, authors.countPublished(search));
    }

    public PublicAuthorDto.Detail findAuthor(String slug, String language) {
        AuthorRow row = authors.findBySlug(slug, true).orElseThrow(ApiException::notFound);
        List<BookRow> authorBooks = books.byAuthor(row.id(), true);
        return new PublicAuthorDto.Detail(
                row.slug(),
                row.name(),
                FileUrls.publicFile(row.photoFileId()),
                row.bio().in(language),
                row.bio().languageUsedFor(language),
                row.languages(),
                row.country(),
                row.website(),
                toSummaries(authorBooks, language),
                posts.byAuthor(row.id(), false).stream().map(post -> toPostSummary(post, language)).toList(),
                posts.byAuthor(row.id(), true).stream().map(post -> toPostSummary(post, language)).toList());
    }

    public List<PublicBookDto.GenreRef> findGenres(String language) {
        return genres.findAll(language);
    }

    public List<PublicBookDto.Summary> toSummaries(List<BookRow> rows, String language) {
        List<Long> ids = rows.stream().map(BookRow::id).toList();
        Map<Long, List<PublicBookDto.AuthorRef>> byBook = books.authorsOf(ids);
        Map<Long, String> mockups = books.mockupsOf(ids);
        return rows.stream()
                .map(row -> new PublicBookDto.Summary(
                        row.publicId(),
                        row.slug(),
                        row.language(),
                        row.title().in(language),
                        row.title().languageUsedFor(language),
                        byBook.getOrDefault(row.id(), List.of()),
                        FileUrls.publicFile(row.coverFileId()),
                        row.coverAltText(),
                        mockups.get(row.id()),
                        row.price(),
                        row.salePrice(),
                        row.availability(),
                        row.featured(),
                        row.isNew(),
                        row.rtl(),
                        row.publishedOn()))
                .toList();
    }

    /**
     * The two rows under a book: everything else by the same writer first, then books on the
     * same shelf in the same language. Nothing is shown twice and the book itself never is.
     */
    public PublicBookDto.Related findRelated(String slug, String language) {
        BookRow row = books.findBySlug(slug, true).orElseThrow(ApiException::notFound);
        List<BookRow> byAuthor = books.moreByAuthorOf(row.id(), RELATED);
        Set<Long> shown = byAuthor.stream().map(BookRow::id).collect(Collectors.toSet());
        List<BookRow> similar = books.similarTo(row.id(), row.language(), RELATED + shown.size()).stream()
                .filter(other -> !shown.contains(other.id()))
                .limit(RELATED)
                .toList();
        return new PublicBookDto.Related(toSummaries(byAuthor, language), toSummaries(similar, language));
    }

    /**
     * One language never fills a whole row: the books are dealt out one language at a time, in
     * the order they came, so a shelf on the home page reads Kurdish, Arabic, Dutch, English.
     */
    public static List<BookRow> mixLanguages(List<BookRow> rows) {
        Map<String, List<BookRow>> byLanguage = new LinkedHashMap<>();
        rows.forEach(row -> byLanguage.computeIfAbsent(row.language(), key -> new ArrayList<>()).add(row));
        List<BookRow> mixed = new ArrayList<>(rows.size());
        while (mixed.size() < rows.size()) {
            for (List<BookRow> ofOneLanguage : byLanguage.values()) {
                if (!ofOneLanguage.isEmpty()) {
                    mixed.add(ofOneLanguage.removeFirst());
                }
            }
        }
        return mixed;
    }

    public PublicPostDto.Summary toPostSummary(PostRow row, String language) {
        return new PublicPostDto.Summary(
                row.slug(),
                row.type(),
                row.title().in(language),
                row.title().languageUsedFor(language),
                row.intro().in(language),
                row.eventAt(),
                row.eventEndAt(),
                row.place(),
                FileUrls.publicFile(row.imageFileId()),
                row.publishedAt(),
                row.isUpcoming());
    }

    private String metaDescription(BookRow row, String language) {
        String written = row.metaDescription().in(language);
        return written.isBlank() ? shorten(row.summaryShort().in(language), 160) : written;
    }

    private String shorten(String text, int maximum) {
        if (text == null) {
            return "";
        }
        String clean = text.strip();
        if (clean.length() <= maximum) {
            return clean;
        }
        int cut = clean.lastIndexOf(' ', maximum);
        return clean.substring(0, cut < 40 ? maximum : cut).strip() + "…";
    }
}
