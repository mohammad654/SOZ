package nl.sozpublishing.api.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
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

import java.util.List;
import java.util.UUID;

/** News, events, written pages, messages, reviews and the newsletter list. */
@RestController
@RequestMapping("/api/v1/admin")
@Validated
@PreAuthorize("hasAnyRole('STAFF','OWNER')")
public class AdminContentController {

    private final AdminContentService content;

    public AdminContentController(AdminContentService content) {
        this.content = content;
    }

    @GetMapping("/posts")
    public List<AdminDtos.PostRow> posts(@RequestParam(required = false) String type,
                                         @RequestParam(required = false) String status,
                                         @RequestParam(required = false) String lang) {
        return content.posts(type, status, lang);
    }

    @GetMapping("/posts/{id}")
    public AdminDtos.PostDetail post(@PathVariable @Min(1) long id) {
        return content.post(id);
    }

    @PostMapping("/posts")
    public AdminDtos.PostDetail createPost(@RequestBody @Valid AdminRequests.PostForm form) {
        return content.createPost(form);
    }

    @PutMapping("/posts/{id}")
    public AdminDtos.PostDetail updatePost(@PathVariable @Min(1) long id,
                                           @RequestBody @Valid AdminRequests.PostForm form) {
        return content.updatePost(id, form);
    }

    /** A news post may be removed for good. */
    @DeleteMapping("/posts/{id}")
    public void deletePost(@PathVariable @Min(1) long id) {
        content.deletePost(id);
    }

    @GetMapping("/pages")
    public List<AdminDtos.PageRow> pages(@RequestParam(required = false) String lang) {
        return content.pages(lang);
    }

    @GetMapping("/pages/{id}")
    public AdminDtos.PageDetail page(@PathVariable @Min(1) long id) {
        return content.page(id);
    }

    @PostMapping("/pages")
    public AdminDtos.PageDetail createPage(@RequestBody @Valid AdminRequests.PageForm form) {
        return content.createPage(form);
    }

    @PutMapping("/pages/{id}")
    public AdminDtos.PageDetail updatePage(@PathVariable @Min(1) long id,
                                           @RequestBody @Valid AdminRequests.PageForm form) {
        return content.updatePage(id, form);
    }

    @GetMapping("/messages")
    public List<AdminDtos.MessageRow> messages(@RequestParam(defaultValue = "false") boolean openOnly) {
        return content.messages(openOnly);
    }

    @PostMapping("/messages/{id}/handled")
    public List<AdminDtos.MessageRow> handleMessage(@PathVariable @Min(1) long id) {
        return content.handleMessage(id);
    }

    /** A handled message may be cleared away. */
    @DeleteMapping("/messages/{id}")
    public List<AdminDtos.MessageRow> deleteMessage(@PathVariable @Min(1) long id) {
        return content.deleteMessage(id);
    }

    @GetMapping("/reviews")
    public List<AdminDtos.ReviewRow> reviews(@RequestParam(required = false) String status,
                                             @RequestParam(required = false) String lang) {
        return content.reviews(status, lang);
    }

    @PostMapping("/reviews/{id}/decision")
    public List<AdminDtos.ReviewRow> decideReview(@PathVariable UUID id,
                                                  @RequestBody @Valid AdminRequests.ReviewDecisionForm form,
                                                  @RequestParam(required = false) String lang) {
        return content.decideReview(id, form, lang);
    }

    @DeleteMapping("/reviews/{id}")
    public List<AdminDtos.ReviewRow> deleteReview(@PathVariable UUID id,
                                                  @RequestParam(required = false) String lang) {
        return content.deleteReview(id, lang);
    }

    @GetMapping("/newsletter")
    public List<AdminDtos.SubscriberRow> subscribers(
            @RequestParam(defaultValue = "false") boolean activeOnly) {
        return content.subscribers(activeOnly);
    }

    @PostMapping("/newsletter/{id}/unsubscribe")
    public List<AdminDtos.SubscriberRow> unsubscribe(@PathVariable @Min(1) long id) {
        return content.unsubscribe(id);
    }
}
