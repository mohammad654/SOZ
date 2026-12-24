package nl.sozpublishing.api.content;

import nl.sozpublishing.api.catalogue.CatalogueService;
import nl.sozpublishing.api.catalogue.PublicAuthorDto;
import nl.sozpublishing.api.catalogue.PublicBookDto;
import nl.sozpublishing.api.catalogue.PublicPostDto;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.storage.FileUrls;
import nl.sozpublishing.api.catalogue.AuthorRepository;
import nl.sozpublishing.api.catalogue.BookRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/** News, events and the written pages, each in the language that was asked for. */
@Service
@Transactional(readOnly = true)
public class ContentService {

    private final PostRepository posts;
    private final PageRepository pages;
    private final BookRepository books;
    private final AuthorRepository authors;
    private final CatalogueService catalogue;

    public ContentService(PostRepository posts, PageRepository pages, BookRepository books,
                          AuthorRepository authors, CatalogueService catalogue) {
        this.posts = posts;
        this.pages = pages;
        this.books = books;
        this.authors = authors;
        this.catalogue = catalogue;
    }

    public PagedResult<PublicPostDto.Summary> findPosts(String type, boolean eventsOnly,
                                                        PageQuery paging, String language) {
        List<PostRow> rows = posts.findPublished(type, eventsOnly, paging.size(), paging.offset());
        return PagedResult.of(rows.stream().map(row -> catalogue.toPostSummary(row, language)).toList(),
                paging, posts.countPublished(type, eventsOnly));
    }

    public PublicPostDto.Detail findPost(String slug, String language) {
        PostRow row = posts.findBySlug(slug, true).orElseThrow(ApiException::notFound);
        PublicBookDto.Summary book = row.bookId() == null ? null
                : books.findById(row.bookId())
                        .map(found -> catalogue.toSummaries(List.of(found), language).get(0))
                        .orElse(null);
        PublicAuthorDto.Summary author = row.authorId() == null ? null
                : authors.findById(row.authorId())
                        .map(found -> new PublicAuthorDto.Summary(found.slug(), found.name(),
                                FileUrls.publicFile(found.photoFileId()), found.bio().in(language), 0))
                        .orElse(null);
        return new PublicPostDto.Detail(
                row.slug(),
                row.type(),
                row.title().in(language),
                row.title().languageUsedFor(language),
                row.intro().in(language),
                row.body().in(language),
                row.eventAt(),
                row.eventEndAt(),
                row.place(),
                FileUrls.publicFile(row.imageFileId()),
                row.publishedAt(),
                row.isUpcoming(),
                book,
                author);
    }

    public PageResponse findPage(String slug, String language) {
        PageRepository.PageRow row = pages.findBySlug(slug, true).orElseThrow(ApiException::notFound);
        return new PageResponse(
                row.slug(),
                row.title().in(language),
                row.body().in(language),
                row.body().languageUsedFor(language),
                row.legal(),
                row.concept(),
                row.updatedAt());
    }

    /**
     * A written page. {@code concept} is true while the text is still a draft, and the page
     * says so to the visitor, because legal text is never final until someone qualified has
     * checked it (§3.12).
     */
    public record PageResponse(String slug, String title, String body, String bodyLanguage,
                               boolean legal, boolean concept, Instant updatedAt) {
    }
}
