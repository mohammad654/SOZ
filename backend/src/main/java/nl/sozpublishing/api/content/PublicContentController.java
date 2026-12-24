package nl.sozpublishing.api.content;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import nl.sozpublishing.api.catalogue.PublicPostDto;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.text.RequestLanguage;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** News, events and the written pages. */
@RestController
@RequestMapping("/api/v1/public")
@Validated
public class PublicContentController {

    private final ContentService content;
    private final RequestLanguage requestLanguage;

    public PublicContentController(ContentService content, RequestLanguage requestLanguage) {
        this.content = content;
        this.requestLanguage = requestLanguage;
    }

    @GetMapping("/posts")
    public PagedResult<PublicPostDto.Summary> posts(
            @RequestParam(required = false) @Size(max = 20) String type,
            @RequestParam(required = false, defaultValue = "false") boolean eventsOnly,
            @RequestParam(required = false) @Min(0) Integer page,
            @RequestParam(required = false) @Min(1) @Max(100) Integer size,
            @RequestParam(required = false) String lang,
            HttpServletRequest request) {
        return content.findPosts(type, eventsOnly, PageQuery.of(page, size, null),
                requestLanguage.of(lang, request));
    }

    @GetMapping("/posts/{slug}")
    public PublicPostDto.Detail post(@PathVariable @Size(max = 160) String slug,
                                     @RequestParam(required = false) String lang,
                                     HttpServletRequest request) {
        return content.findPost(slug, requestLanguage.of(lang, request));
    }

    @GetMapping("/pages/{slug}")
    public ContentService.PageResponse page(@PathVariable @Size(max = 160) String slug,
                                            @RequestParam(required = false) String lang,
                                            HttpServletRequest request) {
        return content.findPage(slug, requestLanguage.of(lang, request));
    }
}
