package nl.sozpublishing.api.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.storage.StoredFile;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/** Books, authors, genres, stock and uploads, for STAFF and OWNER (§11). */
@RestController
@RequestMapping("/api/v1/admin")
@Validated
@PreAuthorize("hasAnyRole('STAFF','OWNER')")
public class AdminCatalogueController {

    private final AdminCatalogueService catalogue;
    private final AdminFileService files;

    public AdminCatalogueController(AdminCatalogueService catalogue, AdminFileService files) {
        this.catalogue = catalogue;
        this.files = files;
    }

    // ---------------------------------------------------------------- books

    @GetMapping("/books")
    public PagedResult<AdminDtos.BookRow> books(@RequestParam(required = false) String status,
                                                @RequestParam(required = false) String search,
                                                @RequestParam(required = false) String bookLang,
                                                @RequestParam(required = false) @Min(1) Long genre,
                                                @RequestParam(required = false) Integer page,
                                                @RequestParam(required = false) Integer size,
                                                @RequestParam(required = false) String sort,
                                                @RequestParam(required = false) String lang) {
        return catalogue.books(status, search, bookLang, genre, PageQuery.of(page, size, sort), lang);
    }

    @GetMapping("/books/counts")
    public List<AdminDtos.StatusCount> bookCounts() {
        return catalogue.booksByStatus();
    }

    @GetMapping("/books/{id}")
    public AdminDtos.BookDetail book(@PathVariable @Min(1) long id) {
        return catalogue.book(id);
    }

    @PostMapping("/books")
    public AdminDtos.BookDetail createBook(@RequestBody @Valid AdminRequests.BookForm form) {
        return catalogue.createBook(form);
    }

    @PutMapping("/books/{id}")
    public AdminDtos.BookDetail updateBook(@PathVariable @Min(1) long id,
                                           @RequestBody @Valid AdminRequests.BookForm form) {
        return catalogue.updateBook(id, form);
    }

    @PostMapping("/books/{id}/status")
    public AdminDtos.BookDetail changeBookStatus(@PathVariable @Min(1) long id,
                                                 @RequestBody @Valid AdminRequests.BookStatusForm form) {
        return catalogue.changeBookStatus(id, form);
    }

    @PostMapping("/books/{id}/preview")
    public AdminDtos.BookDetail makePreview(@PathVariable @Min(1) long id,
                                            @RequestBody @Valid AdminRequests.PreviewForm form) {
        return catalogue.makePreview(id, form);
    }

    // ---------------------------------------------------------------- stock

    /** Removing a book for good is the owner's alone, and only while nothing holds it. */
    @DeleteMapping("/books/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public void deleteBook(@PathVariable @Min(1) long id) {
        catalogue.deleteBook(id);
    }

    @GetMapping("/stock")
    public List<AdminDtos.StockRow> stock(@RequestParam(required = false) String lang) {
        return catalogue.stock(lang);
    }

    @GetMapping("/stock/movements")
    public List<AdminDtos.StockMovementRow> movements(@RequestParam(required = false) Long bookId,
                                                      @RequestParam(required = false) String lang) {
        return catalogue.movements(bookId, lang);
    }

    @PostMapping("/stock/movements")
    public List<AdminDtos.StockMovementRow> moveStock(
            @RequestBody @Valid AdminRequests.StockMovementForm form,
            @RequestParam(required = false) String lang) {
        return catalogue.moveStock(form, lang);
    }

    // ---------------------------------------------------------------- authors and genres

    @GetMapping("/authors")
    public List<AdminDtos.AuthorRow> authors(@RequestParam(required = false) String lang) {
        return catalogue.authors(lang);
    }

    @GetMapping("/authors/{id}")
    public AdminDtos.AuthorDetail author(@PathVariable @Min(1) long id) {
        return catalogue.author(id);
    }

    @PostMapping("/authors")
    public AdminDtos.AuthorDetail createAuthor(@RequestBody @Valid AdminRequests.AuthorForm form) {
        return catalogue.createAuthor(form);
    }

    @PutMapping("/authors/{id}")
    public AdminDtos.AuthorDetail updateAuthor(@PathVariable @Min(1) long id,
                                               @RequestBody @Valid AdminRequests.AuthorForm form) {
        return catalogue.updateAuthor(id, form);
    }

    /** An author goes only when nothing holds them any more. */
    @DeleteMapping("/authors/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public void deleteAuthor(@PathVariable @Min(1) long id) {
        catalogue.deleteAuthor(id);
    }

    @GetMapping("/genres")
    public List<AdminDtos.GenreRow> genres() {
        return catalogue.genres();
    }

    @PostMapping("/genres")
    public List<AdminDtos.GenreRow> createGenre(@RequestBody @Valid AdminRequests.GenreForm form) {
        return catalogue.createGenre(form);
    }

    @PutMapping("/genres/{id}")
    public List<AdminDtos.GenreRow> updateGenre(@PathVariable @Min(1) long id,
                                                @RequestBody @Valid AdminRequests.GenreForm form) {
        return catalogue.updateGenre(id, form);
    }

    // ---------------------------------------------------------------- files

    /** A genre goes only when no book stands in it. */
    @DeleteMapping("/genres/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public List<AdminDtos.GenreRow> deleteGenre(@PathVariable @Min(1) long id) {
        return catalogue.deleteGenre(id);
    }

    @GetMapping("/files")
    public List<AdminDtos.FileRow> fileList() {
        return files.recent(100);
    }

    @PostMapping("/files/images")
    public AdminDtos.FileRow uploadImage(@RequestParam("file") MultipartFile file) {
        return files.uploadImage(file);
    }

    @PostMapping("/files/pdf")
    public AdminDtos.FileRow uploadPdf(@RequestParam("file") MultipartFile file) {
        return files.uploadPdf(file);
    }

    @PostMapping("/files/documents")
    public AdminDtos.FileRow uploadDocument(@RequestParam("file") MultipartFile file) {
        return files.uploadDocument(file);
    }

    /** Staff may look at any stored file; nothing is cached, because some of it is private. */
    @GetMapping("/files/{id}/content")
    public ResponseEntity<byte[]> content(@PathVariable @Min(1) long id) {
        StoredFile file = files.file(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header("X-Content-Type-Options", "nosniff")
                .body(files.read(file));
    }
}
