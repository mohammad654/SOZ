package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * News, events, written pages, messages, reviews and the newsletter list. Every text has a tab per
 * language, and the answer says which languages are still empty, so nothing is published half.
 */
@Service
public class AdminContentService {

    private static final Set<String> POST_TYPES =
            Set.of("NEWS", "PRESENTATION", "SIGNING", "CULTURE", "FAIR", "INTERVIEW");
    private static final Set<String> CONTENT_STATUSES = Set.of("DRAFT", "PUBLISHED");

    private final AdminContentRepository content;
    private final AdminTexts texts;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Languages languages;
    private final PublicIds publicIds;

    public AdminContentService(AdminContentRepository content, AdminTexts texts, AuditService audit,
                               CurrentUser currentUser, Languages languages,
                               PublicIds publicIds) {
        this.content = content;
        this.texts = texts;
        this.audit = audit;
        this.currentUser = currentUser;
        this.languages = languages;
        this.publicIds = publicIds;
    }

    // ---------------------------------------------------------------- posts

    public List<AdminDtos.PostRow> posts(String type, String status, String language) {
        return content.posts(blankToNull(type), blankToNull(status),
                languages.resolve(language), texts.codes());
    }

    public AdminDtos.PostDetail post(UUID publicId) {
        return postDetail(publicIds.require("posts", publicId));
    }

    private AdminDtos.PostDetail postDetail(long id) {
        return content.post(id, texts.codes()).orElseThrow(ApiException::notFound);
    }

    @Transactional
    public AdminDtos.PostDetail createPost(AdminRequests.PostForm form) {
        checkPost(form);
        long id = conflictAware(() -> content.insertPost(form, postTexts(form), postRefs(form)));
        return postDetail(id);
    }

    @Transactional
    public AdminDtos.PostDetail updatePost(UUID publicId, AdminRequests.PostForm form) {
        checkPost(form);
        long id = publicIds.require("posts", publicId);
        conflictAware(() -> {
            content.updatePost(id, form, postTexts(form), postRefs(form));
            return id;
        });
        return postDetail(id);
    }

    /** A post may point at a book, an author and a picture; each arrives as its uuid (§11). */
    private AdminContentRepository.PostRefs postRefs(AdminRequests.PostForm form) {
        return new AdminContentRepository.PostRefs(
                publicIds.optional("books", form.bookId()),
                publicIds.optional("authors", form.authorId()),
                publicIds.optional("stored_files", form.imageFileId()));
    }

    private LocalizedText[] postTexts(AdminRequests.PostForm form) {
        return new LocalizedText[]{
                texts.required(form.title(), "title"),
                texts.clean(form.intro()),
                texts.clean(form.body())};
    }

    private void checkPost(AdminRequests.PostForm form) {
        if (!POST_TYPES.contains(form.type())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "type", "unknown");
        }
        if (!CONTENT_STATUSES.contains(form.status())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "status", "unknown");
        }
        if (form.eventEndAt() != null && form.eventAt() != null
                && form.eventEndAt().isBefore(form.eventAt())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "eventEndAt", "beforeStart");
        }
    }

    // ---------------------------------------------------------------- pages

    public List<AdminDtos.PageRow> pages(String language) {
        return content.pages(languages.resolve(language), texts.codes());
    }

    public AdminDtos.PageDetail page(UUID publicId) {
        return pageDetail(publicIds.require("pages", publicId));
    }

    private AdminDtos.PageDetail pageDetail(long id) {
        return content.page(id, texts.codes()).orElseThrow(ApiException::notFound);
    }

    @Transactional
    public AdminDtos.PageDetail createPage(AdminRequests.PageForm form) {
        checkStatus(form.status());
        long id = conflictAware(() -> content.insertPage(form,
                texts.required(form.title(), "title"), texts.clean(form.body())));
        return pageDetail(id);
    }

    /**
     * A legal page stays a draft until somebody qualified has read it, so the flag that says so
     * cannot be dropped by accident: it is part of the form and shown on the page itself.
     */
    @Transactional
    public AdminDtos.PageDetail updatePage(UUID publicId, AdminRequests.PageForm form) {
        checkStatus(form.status());
        long id = publicIds.require("pages", publicId);
        conflictAware(() -> {
            content.updatePage(id, form,
                    texts.required(form.title(), "title"), texts.clean(form.body()));
            return id;
        });
        return pageDetail(id);
    }

    // ---------------------------------------------------------------- messages

    public List<AdminDtos.MessageRow> messages(boolean openOnly) {
        return content.messages(openOnly);
    }

    @Transactional
    public List<AdminDtos.MessageRow> handleMessage(UUID publicId) {
        long id = publicIds.require("contact_messages", publicId);
        content.handleMessage(id, currentUser.requireId());
        return content.messages(false);
    }

    /** A message is cleared away only once it has been handled. */
    @Transactional
    public List<AdminDtos.MessageRow> deleteMessage(UUID publicId) {
        long id = publicIds.require("contact_messages", publicId);
        boolean handled = content.messageHandled(id).orElseThrow(ApiException::notFound);
        if (!handled) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "Handle the message before removing it");
        }
        record(AuditActions.MESSAGE_DELETED, "message", id, Map.of());
        content.deleteMessage(id);
        return content.messages(false);
    }

    // ---------------------------------------------------------------- reviews

    public List<AdminDtos.ReviewRow> reviews(String status, String language) {
        return content.reviews(blankToNull(status), languages.resolve(language), 200);
    }

    /** A review is read before it reaches a book page; what is refused keeps its reason in the log. */
    @Transactional
    public List<AdminDtos.ReviewRow> decideReview(UUID publicId, AdminRequests.ReviewDecisionForm form,
                                                  String language) {
        long id = publicIds.require("reviews", publicId);
        SozPrincipal me = currentUser.require();
        boolean approve = Boolean.TRUE.equals(form.approve());
        content.decideReview(id, approve, me.id());
        audit.record(me.id(), me.email(), AuditActions.REVIEW_DECIDED, "review", id,
                Map.of("approved", approve, "reason", form.reason() == null ? "-" : form.reason()));
        return reviews(null, language);
    }

    /** A review may go for good; the book keeps its other reviews. */
    @Transactional
    public List<AdminDtos.ReviewRow> deleteReview(UUID publicId, String language) {
        long id = publicIds.require("reviews", publicId);
        record(AuditActions.REVIEW_DELETED, "review", id, Map.of());
        content.deleteReview(id);
        return reviews(null, language);
    }

    // ---------------------------------------------------------------- newsletter

    public List<AdminDtos.SubscriberRow> subscribers(boolean activeOnly) {
        return content.subscribers(activeOnly);
    }

    @Transactional
    public List<AdminDtos.SubscriberRow> unsubscribe(UUID publicId) {
        content.unsubscribe(publicIds.require("newsletter_subscribers", publicId));
        return content.subscribers(false);
    }

    // ---------------------------------------------------------------- removal

    /** A news post may go for good; nothing else hangs on it. */
    @Transactional
    public void deletePost(UUID publicId) {
        long id = publicIds.require("posts", publicId);
        AdminDtos.PostDetail post = postDetail(id);
        record(AuditActions.POST_DELETED, "post", id, Map.of("slug", post.slug()));
        content.deletePost(id);
    }

    private void record(String action, String entity, long id, Map<String, Object> detail) {
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), action, entity, id, detail);
    }

    // ---------------------------------------------------------------- helpers

    private void checkStatus(String status) {
        if (!CONTENT_STATUSES.contains(status)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "status", "unknown");
        }
    }

    private long conflictAware(java.util.function.Supplier<Long> work) {
        try {
            return work.get();
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That slug is already in use");
        }
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
