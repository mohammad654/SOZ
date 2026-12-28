package nl.sozpublishing.api.catalogue;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.storage.FileStorage;
import nl.sozpublishing.api.common.storage.FileVisibility;
import nl.sozpublishing.api.common.storage.StoredFile;
import nl.sozpublishing.api.common.text.RequestLanguage;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** The catalogue as a visitor reads it: books, authors, genres, covers and the look inside. */
@RestController
@RequestMapping("/api/v1/public")
@Validated
public class PublicCatalogueController {

    private final CatalogueService catalogue;
    private final PreviewService previews;
    private final FileStorage files;
    private final RequestLanguage requestLanguage;

    public PublicCatalogueController(CatalogueService catalogue, PreviewService previews,
                                     FileStorage files, RequestLanguage requestLanguage) {
        this.catalogue = catalogue;
        this.previews = previews;
        this.files = files;
        this.requestLanguage = requestLanguage;
    }

    @GetMapping("/books")
    public PagedResult<PublicBookDto.Summary> books(
            @RequestParam(required = false) @Size(max = 120) String q,
            @RequestParam(required = false) @Size(max = 10) String language,
            @RequestParam(required = false) @Size(max = 80) String genre,
            @RequestParam(required = false) @Size(max = 120) String author,
            @RequestParam(required = false) @Size(max = 20) String binding,
            @RequestParam(required = false) @DecimalMin("0") BigDecimal minPrice,
            @RequestParam(required = false) @DecimalMin("0") BigDecimal maxPrice,
            @RequestParam(required = false, defaultValue = "false") boolean orderable,
            @RequestParam(required = false) @Size(max = 20) String sort,
            @RequestParam(required = false) @Min(0) Integer page,
            @RequestParam(required = false) @Min(1) @Max(100) Integer size,
            @RequestParam(required = false) String lang,
            HttpServletRequest request) {
        String wanted = BookQuery.binding(binding);
        BookQuery query = orderable
                ? BookQuery.store(q, language, genre, wanted, minPrice, maxPrice)
                : BookQuery.publicCatalogue(q, language, genre, author, wanted, minPrice, maxPrice);
        return catalogue.findBooks(query, PageQuery.of(page, size, sort),
                requestLanguage.of(lang, request));
    }

    @GetMapping("/books/{slug}")
    public PublicBookDto.Detail book(@PathVariable @Size(max = 160) String slug,
                                     @RequestParam(required = false) String lang,
                                     HttpServletRequest request) {
        return catalogue.findBook(slug, requestLanguage.of(lang, request));
    }

    /** What stands under a book: more by its writer, and books like it. */
    @GetMapping("/books/{slug}/related")
    public PublicBookDto.Related related(@PathVariable @Size(max = 160) String slug,
                                         @RequestParam(required = false) String lang,
                                         HttpServletRequest request) {
        return catalogue.findRelated(slug, requestLanguage.of(lang, request));
    }

    /** One chosen page of the look inside, as a watermarked image. The PDF is never served. */
    @GetMapping("/books/{slug}/preview/{page}")
    public ResponseEntity<byte[]> preview(@PathVariable @Size(max = 160) String slug,
                                          @PathVariable @Min(1) @Max(9999) int page) {
        byte[] image = previews.imageOf(slug, page).orElseThrow(ApiException::notFound);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.maxAge(Duration.ofHours(6)).cachePublic())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .body(image);
    }

    @GetMapping("/genres")
    public List<PublicBookDto.GenreRef> genres(@RequestParam(required = false) String lang,
                                               HttpServletRequest request) {
        return catalogue.findGenres(requestLanguage.of(lang, request));
    }

    @GetMapping("/authors")
    public PagedResult<PublicAuthorDto.Summary> authors(
            @RequestParam(required = false) @Size(max = 120) String q,
            @RequestParam(required = false) @Min(0) Integer page,
            @RequestParam(required = false) @Min(1) @Max(100) Integer size,
            @RequestParam(required = false) String lang,
            HttpServletRequest request) {
        return catalogue.findAuthors(q, PageQuery.of(page, size, null), requestLanguage.of(lang, request));
    }

    @GetMapping("/authors/{slug}")
    public PublicAuthorDto.Detail author(@PathVariable @Size(max = 160) String slug,
                                         @RequestParam(required = false) String lang,
                                         HttpServletRequest request) {
        return catalogue.findAuthor(slug, requestLanguage.of(lang, request));
    }

    /** Covers and photographs. Only files marked public are ever served here. */
    @GetMapping("/files/{id}")
    public ResponseEntity<byte[]> file(@PathVariable UUID id) {
        StoredFile file = files.getByPublicId(id);
        if (file.visibility() != FileVisibility.PUBLIC) {
            throw ApiException.notFound();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .body(files.read(file));
    }
}
