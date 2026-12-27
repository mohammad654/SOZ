package nl.sozpublishing.api.content;

import jakarta.servlet.http.HttpServletRequest;
import nl.sozpublishing.api.catalogue.AuthorRepository;
import nl.sozpublishing.api.catalogue.BookQuery;
import nl.sozpublishing.api.catalogue.BookRepository;
import nl.sozpublishing.api.catalogue.CatalogueService;
import nl.sozpublishing.api.catalogue.GenreRepository;
import nl.sozpublishing.api.catalogue.PublicAuthorDto;
import nl.sozpublishing.api.catalogue.PublicBookDto;
import nl.sozpublishing.api.catalogue.PublicPostDto;
import nl.sozpublishing.api.catalogue.ReviewRepository;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.storage.FileUrls;
import nl.sozpublishing.api.common.text.RequestLanguage;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

/**
 * What every page needs before it can show anything: the settings of the site, and the home
 * page itself (R4.1) in one request.
 */
@RestController
@RequestMapping("/api/v1/public")
public class PublicSiteController {

    private static final int HOME_BOOKS = 6;
    private static final int HOME_VOICES = 3;

    private final SozProperties properties;
    private final RequestLanguage requestLanguage;
    private final BookRepository books;
    private final AuthorRepository authors;
    private final PostRepository posts;
    private final CatalogueService catalogue;
    private final ReviewRepository reviews;
    private final GenreRepository genres;

    public PublicSiteController(SozProperties properties, RequestLanguage requestLanguage,
                                BookRepository books, AuthorRepository authors, PostRepository posts,
                                CatalogueService catalogue, ReviewRepository reviews,
                                GenreRepository genres) {
        this.properties = properties;
        this.requestLanguage = requestLanguage;
        this.books = books;
        this.authors = authors;
        this.posts = posts;
        this.catalogue = catalogue;
        this.reviews = reviews;
        this.genres = genres;
    }

    @GetMapping("/config")
    public ConfigResponse config() {
        return new ConfigResponse(
                properties.site().languages(),
                properties.site().defaultLanguage(),
                properties.payments().methods(),
                properties.shop().freeShippingFrom(),
                properties.shop().quoteValidDays(),
                properties.analytics().gaId(),
                properties.demoData(),
                new ContactDetails("info@sozpublishing.nl", "+31 6 18255346",
                        "https://wa.me/31618255346",
                        "https://www.facebook.com/share/1K9tsdnD3W/",
                        "https://www.instagram.com/sozpublishing"));
    }

    @GetMapping("/home")
    public HomeResponse home(@RequestParam(required = false) String lang, HttpServletRequest request) {
        String language = requestLanguage.of(lang, request);
        List<PublicAuthorDto.Summary> authorSummaries = authors.findPublished(null, 4, 0).stream()
                .map(row -> new PublicAuthorDto.Summary(row.slug(), row.name(),
                        FileUrls.publicFile(row.photoFileId()), shorten(row.bio().in(language)), 0))
                .toList();
        return new HomeResponse(
                catalogue.toSummaries(CatalogueService.mixLanguages(books.featured(HOME_BOOKS)), language),
                catalogue.toSummaries(CatalogueService.mixLanguages(books.newest(HOME_BOOKS)), language),
                catalogue.toSummaries(CatalogueService.mixLanguages(books.onSale(HOME_BOOKS)), language),
                authorSummaries,
                posts.upcomingEvents(3).stream().map(post -> catalogue.toPostSummary(post, language)).toList(),
                posts.latestNews(3).stream().map(post -> catalogue.toPostSummary(post, language)).toList(),
                figures(),
                reviews.latestApproved(HOME_VOICES).stream()
                        .map(row -> new PublicBookDto.Voice(
                                row.id(), row.rating(), row.title(), row.body(), row.reader(), row.date(),
                                row.bookSlug(), row.bookTitle().in(language),
                                row.bookTitle().languageUsedFor(language), row.rtl(),
                                FileUrls.publicFile(row.coverFileId())))
                        .toList());
    }

    /**
     * What the house really holds, counted in the database itself: no figure on the home page is
     * ever written by hand.
     */
    private Figures figures() {
        return new Figures(
                books.count(BookQuery.publicCatalogue(null, null, null, null, null, null, null)),
                authors.countPublished(null),
                properties.site().languages().size(),
                genres.findAllRaw().size());
    }

    private String shorten(String text) {
        if (text == null) {
            return "";
        }
        String clean = text.strip();
        return clean.length() <= 180 ? clean : clean.substring(0, 180).strip() + "…";
    }

    /** The settings the browser needs: languages, payment methods and how to reach Soz. */
    public record ConfigResponse(
            List<String> languages,
            String defaultLanguage,
            List<String> paymentMethods,
            BigDecimal freeShippingFrom,
            int quoteValidDays,
            String analyticsId,
            boolean demoData,
            ContactDetails contact) {
    }

    public record ContactDetails(String email, String phone, String whatsapp,
                                 String facebook, String instagram) {
    }

    /** Everything the home page shows (R4.1), in one request. */
    public record HomeResponse(
            List<PublicBookDto.Summary> featured,
            List<PublicBookDto.Summary> newest,
            /** The books that cost less today than their own price. */
            List<PublicBookDto.Summary> sale,
            List<PublicAuthorDto.Summary> authors,
            List<PublicPostDto.Summary> events,
            List<PublicPostDto.Summary> news,
            /** What the house holds, counted in the database. */
            Figures figures,
            /** What readers wrote, newest first; empty until staff has approved one. */
            List<PublicBookDto.Voice> voices) {
    }

    /** Four counts, each one read from the data and never claimed. */
    public record Figures(long books, long writers, int languages, int genres) {
    }
}
