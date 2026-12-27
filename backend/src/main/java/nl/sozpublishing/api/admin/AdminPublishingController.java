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

/** Projects, manuscripts and documents, for STAFF and OWNER. */
@RestController
@RequestMapping("/api/v1/admin")
@Validated
@PreAuthorize("hasAnyRole('STAFF','OWNER')")
public class AdminPublishingController {

    private final AdminPublishingService publishing;

    public AdminPublishingController(AdminPublishingService publishing) {
        this.publishing = publishing;
    }

    @GetMapping("/projects")
    public List<AdminDtos.ProjectRow> projects(@RequestParam(required = false) String phase) {
        return publishing.projects(phase);
    }

    @GetMapping("/projects/{id}")
    public AdminDtos.ProjectDetail project(@PathVariable @Min(1) long id,
                                           @RequestParam(required = false) String lang) {
        return publishing.project(id, lang);
    }

    @PostMapping("/projects")
    public AdminDtos.ProjectDetail createProject(@RequestBody @Valid AdminRequests.ProjectForm form,
                                                 @RequestParam(required = false) String lang) {
        return publishing.createProject(form, lang);
    }

    @PutMapping("/projects/{id}")
    public AdminDtos.ProjectDetail updateProject(@PathVariable @Min(1) long id,
                                                 @RequestBody @Valid AdminRequests.ProjectForm form,
                                                 @RequestParam(required = false) String lang) {
        return publishing.updateProject(id, form, lang);
    }

    /** A project goes only while it is still at the intake, with no paper or cost on it. */
    @DeleteMapping("/projects/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public void deleteProject(@PathVariable @Min(1) long id) {
        publishing.deleteProject(id);
    }

    @PostMapping("/projects/{id}/phase")
    public AdminDtos.ProjectDetail movePhase(@PathVariable @Min(1) long id,
                                             @RequestBody @Valid AdminRequests.PhaseMoveForm form,
                                             @RequestParam(required = false) String lang) {
        return publishing.movePhase(id, form, lang);
    }

    @PostMapping("/projects/{id}/notes")
    public AdminDtos.ProjectDetail addNote(@PathVariable @Min(1) long id,
                                           @RequestBody @Valid AdminRequests.ProjectNoteForm form,
                                           @RequestParam(required = false) String lang) {
        return publishing.addNote(id, form, lang);
    }

    @GetMapping("/manuscripts")
    public List<AdminDtos.ManuscriptRow> manuscripts(@RequestParam(required = false) String status) {
        return publishing.manuscripts(status);
    }

    @PostMapping("/manuscripts/{id}/decision")
    public List<AdminDtos.ManuscriptRow> decide(@PathVariable @Min(1) long id,
                                                @RequestBody @Valid AdminRequests.ManuscriptDecision form) {
        return publishing.decide(id, form);
    }

    /** A declined manuscript may be cleared away. */
    @DeleteMapping("/manuscripts/{id}")
    public List<AdminDtos.ManuscriptRow> deleteManuscript(@PathVariable @Min(1) long id) {
        return publishing.deleteManuscript(id);
    }

    @GetMapping("/documents")
    public List<AdminDtos.DocumentRow> documents(@RequestParam(required = false) Long projectId,
                                                 @RequestParam(required = false) Long authorId) {
        return publishing.documents(projectId, authorId);
    }

    @PostMapping("/documents")
    public List<AdminDtos.DocumentRow> addDocument(@RequestBody @Valid AdminRequests.DocumentForm form) {
        return publishing.addDocument(form);
    }

    @PostMapping("/documents/{id}/visibility")
    public List<AdminDtos.DocumentRow> setVisible(@PathVariable @Min(1) long id,
                                                  @RequestParam boolean visible) {
        return publishing.setDocumentVisible(id, visible);
    }

    /** Any paper may go, except a contract. */
    @DeleteMapping("/documents/{id}")
    public List<AdminDtos.DocumentRow> deleteDocument(@PathVariable @Min(1) long id) {
        return publishing.deleteDocument(id);
    }
}
