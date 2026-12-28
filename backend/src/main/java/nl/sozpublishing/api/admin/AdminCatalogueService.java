package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.catalogue.PreviewService;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Books, authors, genres and stock. Adding a book is one screen and one save (R10.2): the texts,
 * the cover, the price, the stock and the preview all travel together.
 */
@Service
public class AdminCatalogueService {

    private static final Set<String> BOOK_STATUSES = Set.of("DRAFT", "PUBLISHED", "COMING_SOON");
    private static final Set<String> BINDINGS = Set.of("PAPERBACK", "HARDCOVER");
    private static final Set<String> STOCK_REASONS = Set.of(
            "PRINT_RUN", "SALE", "RETURN", "CORRECTION", "DAMAGE", "GIFT", "INITIAL");
    /** A book with fewer than this many copies is shown as low stock on the dashboard. */
    public static final int LOW_STOCK = 5;

    private final AdminCatalogueRepository catalogue;
    private final AdminTexts texts;
    private final PreviewService previews;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Languages languages;
    private final PublicIds publicIds;

    public AdminCatalogueService(AdminCatalogueRepository catalogue, AdminTexts texts,
                                 PreviewService previews, AuditService audit,
                                 CurrentUser currentUser, Languages languages,
                                 PublicIds publicIds) {
        this.catalogue = catalogue;
        this.texts = texts;
        this.previews = previews;
        this.audit = audit;
        this.currentUser = currentUser;
        this.languages = languages;
        this.publicIds = publicIds;
    }

    // ---------------------------------------------------------------- books

    public PagedResult<AdminDtos.BookRow> books(String status, String search, String bookLanguage,
                                                UUID genre, PageQuery paging, String language) {
        String wantedStatus = blankToNull(status);
        String wantedSearch = blankToNull(search);
        String wantedLanguage = blankToNull(bookLanguage);
        Long genreId = publicIds.optional("genres", genre);
        long total = catalogue.countBooks(wantedStatus, wantedSearch, wantedLanguage, genreId);
        if (total == 0) {
            return PagedResult.empty(paging);
        }
        return PagedResult.of(
                catalogue.books(wantedStatus, wantedSearch, wantedLanguage, genreId, paging,
                        languages.resolve(language)),
                paging, total);
    }

    /** How many books stand in each status, for the row of counts above the list. */
    public List<AdminDtos.StatusCount> booksByStatus() {
        return catalogue.booksByStatus();
    }

    public AdminDtos.BookDetail book(UUID publicId) {
        return bookDetail(publicIds.require("books", publicId));
    }

    private AdminDtos.BookDetail bookDetail(long id) {
        return catalogue.book(id, texts.codes()).orElseThrow(ApiException::notFound);
    }

    @Transactional
    public AdminDtos.BookDetail createBook(AdminRequests.BookForm form) {
        LocalizedText[] parts = bookTexts(form);
        check(form);
        BookRefs refs = refsOf(form);
        long id = insertOrConflict(() ->
                catalogue.insertBook(form, parts, searchText(parts, form.isbn(), refs), refs.files()));
        saveBookLinks(id, refs);
        recordBook(id, "created", form);
        return bookDetail(id);
    }

    @Transactional
    public AdminDtos.BookDetail updateBook(UUID publicId, AdminRequests.BookForm form) {
        long id = publicIds.require("books", publicId);
        LocalizedText[] parts = bookTexts(form);
        check(form);
        BookRefs refs = refsOf(form);
        insertOrConflict(() -> {
            catalogue.updateBook(id, form, parts, searchText(parts, form.isbn(), refs), refs.files());
            return id;
        });
        saveBookLinks(id, refs);
        recordBook(id, "updated", form);
        return bookDetail(id);
    }

    /**
     * Everything a book form points at, turned from its uuid into the key inside the database.
     * A uuid that belongs to nothing stops the save with a 404, before anything is written.
     */
    private record BookRefs(AdminCatalogueRepository.BookFiles files, List<Long> authorIds,
                            List<Long> genreIds) {
    }

    private BookRefs refsOf(AdminRequests.BookForm form) {
        return new BookRefs(
                new AdminCatalogueRepository.BookFiles(
                        publicIds.optional("stored_files", form.coverFileId()),
                        publicIds.optional("stored_files", form.previewPdfFileId())),
                publicIds.requireAll("authors", form.authorIds()),
                publicIds.requireAll("genres", form.genreIds() == null ? List.of() : form.genreIds()));
    }

    private void saveBookLinks(long id, BookRefs refs) {
        catalogue.setBookAuthors(id, refs.authorIds());
        catalogue.setBookGenres(id, refs.genreIds());
    }

    /** Pages of the preview PDF are rendered to watermarked images; the PDF stays on the server. */
    @Transactional
    public AdminDtos.BookDetail makePreview(UUID publicId, AdminRequests.PreviewForm form) {
        long id = publicIds.require("books", publicId);
        SozPrincipal me = currentUser.require();
        previews.generate(id, form.pageNumbers(), me.id());
        audit.record(me.id(), me.email(), AuditActions.BOOK_SAVED, "book", id,
                Map.of("preview", form.pageNumbers().size()));
        return bookDetail(id);
    }

    /** The one change a row on the list may make: a book to draft, published or coming soon. */
    @Transactional
    public AdminDtos.BookDetail changeBookStatus(UUID publicId, AdminRequests.BookStatusForm form) {
        long id = publicIds.require("books", publicId);
        if (!BOOK_STATUSES.contains(form.status())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "status", "unknown");
        }
        AdminDtos.BookDetail book = bookDetail(id);
        catalogue.setBookStatus(id, form.status());
        record(AuditActions.BOOK_SAVED, "book", id,
                Map.of("change", "status", "slug", book.slug(), "status", form.status()));
        return bookDetail(id);
    }

    private LocalizedText[] bookTexts(AdminRequests.BookForm form) {
        return new LocalizedText[]{
                texts.required(form.title(), "title"),
                texts.clean(form.subtitle()),
                texts.clean(form.summaryShort()),
                texts.clean(form.summaryLong()),
                texts.clean(form.metaDescription())};
    }

    private String searchText(LocalizedText[] parts, String isbn, BookRefs refs) {
        return catalogue.searchTextFor(parts[0], parts[1], isbn, refs.authorIds());
    }

    private void check(AdminRequests.BookForm form) {
        if (!BOOK_STATUSES.contains(form.status())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "status", "unknown");
        }
        if (form.binding() != null && !form.binding().isBlank() && !BINDINGS.contains(form.binding())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "binding", "unknown");
        }
        if (!languages.supports(form.language())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "language", "unknown");
        }
        if (form.salePrice() != null && form.salePrice().compareTo(form.price()) > 0) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "salePrice", "abovePrice");
        }
        if (form.price().compareTo(BigDecimal.ZERO) < 0) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "price", "negative");
        }
        if (form.authorIds().isEmpty()) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "authorIds", "required");
        }
    }

    private void recordBook(long id, String what, AdminRequests.BookForm form) {
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), AuditActions.BOOK_SAVED, "book", id,
                Map.of("change", what, "slug", form.slug(), "status", form.status()));
    }

    // ---------------------------------------------------------------- stock

    public List<AdminDtos.StockRow> stock(String language) {
        return catalogue.allStock(languages.resolve(language));
    }

    /** The size of the house for the first screen: titles published and authors carried. */
    public int countPublished() {
        return (int) catalogue.countBooks("PUBLISHED", null, null, null);
    }

    public int countAuthors() {
        return catalogue.countAuthors();
    }

    public List<AdminDtos.StockRow> lowStock(String language) {
        return catalogue.stock(languages.resolve(language), LOW_STOCK, 20);
    }

    public List<AdminDtos.StockMovementRow> movements(UUID book, String language) {
        return catalogue.movements(publicIds.optional("books", book), 100,
                languages.resolve(language));
    }

    /** Stock changes only through a movement with a reason, never by typing a new number. */
    @Transactional
    public List<AdminDtos.StockMovementRow> moveStock(AdminRequests.StockMovementForm form, String language) {
        if (!STOCK_REASONS.contains(form.reason())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "reason", "unknown");
        }
        if (form.quantity() == 0) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "quantity", "zero");
        }
        long bookId = publicIds.require("books", form.bookId());
        SozPrincipal me = currentUser.require();
        catalogue.moveStock(form, bookId, me.id());
        audit.record(me.id(), me.email(), AuditActions.STOCK_MOVED, "book", bookId,
                Map.of("quantity", form.quantity(), "reason", form.reason()));
        return movements(form.bookId(), language);
    }

    // ---------------------------------------------------------------- authors

    public List<AdminDtos.AuthorRow> authors(String language) {
        return catalogue.authors(languages.resolve(language));
    }

    public AdminDtos.AuthorDetail author(UUID publicId) {
        return authorDetail(publicIds.require("authors", publicId));
    }

    private AdminDtos.AuthorDetail authorDetail(long id) {
        return catalogue.author(id, texts.codes()).orElseThrow(ApiException::notFound);
    }

    @Transactional
    public AdminDtos.AuthorDetail createAuthor(AdminRequests.AuthorForm form) {
        Long userId = publicIds.optional("users", form.userId());
        Long photoFileId = publicIds.optional("stored_files", form.photoFileId());
        long id = insertOrConflict(() ->
                catalogue.insertAuthor(form, texts.clean(form.bio()), userId, photoFileId));
        return authorDetail(id);
    }

    @Transactional
    public AdminDtos.AuthorDetail updateAuthor(UUID publicId, AdminRequests.AuthorForm form) {
        long id = publicIds.require("authors", publicId);
        Long userId = publicIds.optional("users", form.userId());
        insertOrConflict(() -> {
            catalogue.updateAuthor(id, form, texts.clean(form.bio()), userId,
                    publicIds.optional("stored_files", form.photoFileId()));
            return id;
        });
        return authorDetail(id);
    }

    // ---------------------------------------------------------------- genres

    public List<AdminDtos.GenreRow> genres() {
        return catalogue.genres(texts.codes());
    }

    @Transactional
    public List<AdminDtos.GenreRow> createGenre(AdminRequests.GenreForm form) {
        insertOrConflict(() -> catalogue.insertGenre(form, texts.required(form.name(), "name")));
        return genres();
    }

    @Transactional
    public List<AdminDtos.GenreRow> updateGenre(UUID publicId, AdminRequests.GenreForm form) {
        long id = publicIds.require("genres", publicId);
        insertOrConflict(() -> {
            catalogue.updateGenre(id, form, texts.required(form.name(), "name"));
            return id;
        });
        return genres();
    }

    // ---------------------------------------------------------------- removal

    /**
     * A book leaves the catalogue for good only while nothing holds it: no order, no sale, no
     * stock history, no agreement, cost, payout or project. The check and the removal stand in
     * one transaction, and the line in the audit log is written before the row is gone (§6).
     */
    @Transactional
    public void deleteBook(UUID publicId) {
        long id = publicIds.require("books", publicId);
        AdminDtos.BookDetail book = bookDetail(id);
        if (catalogue.bookInUse(id)) {
            throw ApiException.conflict(ErrorCodes.IN_USE, "That book is still used; set it to draft instead");
        }
        record(AuditActions.BOOK_DELETED, "book", id, Map.of("slug", book.slug()));
        catalogue.deleteBook(id);
    }

    /** An author goes only without books, projects, agreements, payouts, documents or invoices. */
    @Transactional
    public void deleteAuthor(UUID publicId) {
        long id = publicIds.require("authors", publicId);
        AdminDtos.AuthorDetail author = authorDetail(id);
        if (catalogue.authorInUse(id)) {
            throw ApiException.conflict(ErrorCodes.IN_USE, "That author is still used");
        }
        record(AuditActions.AUTHOR_DELETED, "author", id, Map.of("slug", author.slug()));
        catalogue.deleteAuthor(id);
    }

    /** A genre goes only when no book stands in it. */
    @Transactional
    public List<AdminDtos.GenreRow> deleteGenre(UUID publicId) {
        long id = publicIds.require("genres", publicId);
        if (catalogue.genreInUse(id)) {
            throw ApiException.conflict(ErrorCodes.IN_USE, "Books still stand in that genre");
        }
        record(AuditActions.GENRE_DELETED, "genre", id, Map.of());
        catalogue.deleteGenre(id);
        return genres();
    }

    private void record(String action, String entity, long id, Map<String, Object> detail) {
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), action, entity, id, detail);
    }

    // ---------------------------------------------------------------- helpers

    /** A slug or an ISBN that is already taken answers as a conflict, not as a server error. */
    private long insertOrConflict(java.util.function.Supplier<Long> work) {
        try {
            return work.get();
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That slug or ISBN is already in use");
        }
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
