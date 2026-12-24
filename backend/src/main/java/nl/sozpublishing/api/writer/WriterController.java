package nl.sozpublishing.api.writer;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.storage.StoredFile;
import nl.sozpublishing.api.publishing.NotificationView;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * The writer portal (R6.1). The filter chain already asks for the writer role; the annotation on
 * the class says it again, so a route that is reached in another way is still refused (§11).
 */
@RestController
@RequestMapping("/api/v1/writer")
@Validated
@PreAuthorize("hasRole('WRITER')")
public class WriterController {

    private final WriterService writers;

    public WriterController(WriterService writers) {
        this.writers = writers;
    }

    @GetMapping("/overview")
    public WriterDtos.Overview overview(@RequestParam(required = false) String lang) {
        return writers.overview(lang);
    }

    @GetMapping("/projects")
    public List<WriterDtos.ProjectSummary> projects() {
        return writers.projects();
    }

    @GetMapping("/projects/{id}")
    public WriterDtos.ProjectDetail project(@PathVariable @Min(1) long id) {
        return writers.project(id);
    }

    @PostMapping("/projects/{id}/decision")
    public WriterDtos.ProjectDetail decide(@PathVariable @Min(1) long id,
                                           @RequestBody @Valid WriterRequests.Decision decision) {
        return writers.decide(id, decision);
    }

    @GetMapping("/sales")
    public WriterDtos.SalesOverview sales(@RequestParam(required = false) String lang) {
        return writers.sales(lang);
    }

    @GetMapping("/royalties")
    public WriterDtos.RoyaltyOverview royalties(@RequestParam(required = false) String lang) {
        return writers.royalties(lang);
    }

    @GetMapping("/documents")
    public List<WriterDtos.DocumentView> documents(@RequestParam(required = false) Long projectId) {
        return writers.documents(projectId);
    }

    /** The file itself, as an attachment, straight from the server. */
    @GetMapping("/documents/{id}/file")
    public ResponseEntity<byte[]> documentFile(@PathVariable @Min(1) long id) {
        StoredFile file = writers.documentFile(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + safeName(file.originalName()) + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(writers.read(file));
    }

    @GetMapping("/notifications")
    public PagedResult<NotificationView> notifications(@RequestParam(required = false) Integer page,
                                                       @RequestParam(required = false) Integer size) {
        return writers.notifications(PageQuery.of(page, size, null));
    }

    @PostMapping("/notifications/{id}/read")
    public void markRead(@PathVariable @Min(1) long id) {
        writers.markNotificationRead(id);
    }

    @PostMapping("/notifications/read")
    public void markAllRead() {
        writers.markAllNotificationsRead();
    }

    /** A file name in a header may hold no quote and no line break. */
    private String safeName(String name) {
        String cleaned = name == null ? "document" : name.replaceAll("[\"\\\\\\r\\n]", "");
        return cleaned.isBlank() ? "document" : cleaned;
    }
}
