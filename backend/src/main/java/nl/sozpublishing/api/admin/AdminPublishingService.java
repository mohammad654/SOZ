package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.Roles;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.publishing.NotificationService;
import nl.sozpublishing.api.publishing.ProjectPhases;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Projects, manuscripts and documents. A project walks the track of §10 one step at a time, and
 * printing waits for the writer's approval unless the owner overrides it with a reason.
 */
@Service
public class AdminPublishingService {

    private static final Set<String> MANUSCRIPT_STATUSES =
            Set.of("RECEIVED", "IN_REVIEW", "ACCEPTED", "DECLINED");
    private static final Set<String> DOCUMENT_KINDS =
            Set.of("CONTRACT", "INVOICE", "PROOF", "COVER", "REPORT", "OTHER");

    private final AdminPublishingRepository publishing;
    private final NotificationService notifications;
    private final AdminPublishingMails mails;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Languages languages;

    public AdminPublishingService(AdminPublishingRepository publishing,
                                  NotificationService notifications, AdminPublishingMails mails,
                                  AuditService audit, CurrentUser currentUser, Languages languages) {
        this.publishing = publishing;
        this.notifications = notifications;
        this.mails = mails;
        this.audit = audit;
        this.currentUser = currentUser;
        this.languages = languages;
    }

    // ---------------------------------------------------------------- projects

    public List<AdminDtos.ProjectRow> projects(String phase) {
        String wanted = phase == null || phase.isBlank() ? null : phase;
        if (wanted != null && !ProjectPhases.isValid(wanted)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "phase", "unknown");
        }
        return publishing.projects(wanted);
    }

    public AdminDtos.ProjectDetail project(long id, String language) {
        AdminDtos.ProjectRow row = publishing.projectRow(id).orElseThrow(ApiException::notFound);
        AdminPublishingRepository.ProjectExtras extras =
                publishing.projectExtras(id, languages.resolve(language)).orElseThrow(ApiException::notFound);
        return new AdminDtos.ProjectDetail(
                row,
                extras.bookId(),
                extras.bookTitle(),
                extras.manuscriptId(),
                extras.internalNote(),
                extras.approvalAskedAt(),
                extras.approvedAt(),
                extras.changesAskedAt(),
                publishing.history(id),
                publishing.documents(id, null));
    }

    @Transactional
    public AdminDtos.ProjectDetail createProject(AdminRequests.ProjectForm form, String language) {
        checkLanguage(form.language());
        long id = publishing.insertProject(form);
        SozPrincipal me = currentUser.require();
        publishing.addEvent(id, "NOTE", null, ProjectPhases.INTAKE, null, null, me.id());
        audit.record(me.id(), me.email(), AuditActions.PROJECT_PHASE, "project", id,
                Map.of("created", form.title()));
        return project(id, language);
    }

    @Transactional
    public AdminDtos.ProjectDetail updateProject(long id, AdminRequests.ProjectForm form, String language) {
        checkLanguage(form.language());
        publishing.updateProject(id, form);
        return project(id, language);
    }

    /**
     * One step forward or back along the track. Each move writes an event, a notification in the
     * portal and a mail in the writer's language (§10).
     */
    @Transactional
    public AdminDtos.ProjectDetail movePhase(long id, AdminRequests.PhaseMoveForm form, String language) {
        AdminDtos.ProjectRow project = publishing.projectRow(id).orElseThrow(ApiException::notFound);
        SozPrincipal me = currentUser.require();
        String wanted = form.phase();
        if (!ProjectPhases.isValid(wanted)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "phase", "unknown");
        }
        if (wanted.equals(project.phase())) {
            throw ApiException.conflict(ErrorCodes.PROJECT_STATE_INVALID, "The project is already there");
        }
        if (Math.abs(ProjectPhases.step(wanted) - ProjectPhases.step(project.phase())) != 1) {
            throw ApiException.conflict(ErrorCodes.PROJECT_STATE_INVALID,
                    "A project moves one step at a time");
        }
        boolean overriding = ProjectPhases.PRINTING.equals(wanted) && !project.approved();
        if (overriding) {
            requireOverride(me, form);
        }
        if (!publishing.movePhase(id, project.phase(), wanted)) {
            throw ApiException.conflict(ErrorCodes.PROJECT_STATE_INVALID, "The project moved on meanwhile");
        }

        publishing.addEvent(id, "PHASE_CHANGE", project.phase(), wanted,
                form.note(), form.internalNote(), me.id());
        if (overriding) {
            publishing.addEvent(id, "PRINT_OVERRIDE", project.phase(), wanted,
                    null, form.overrideReason(), me.id());
            audit.record(me.id(), me.email(), AuditActions.PRINT_OVERRIDE, "project", id,
                    Map.of("reason", form.overrideReason()));
        }
        tellWriter(id, project.title(), wanted, form.note());
        audit.record(me.id(), me.email(), AuditActions.PROJECT_PHASE, "project", id,
                Map.of("from", project.phase(), "to", wanted));
        return project(id, language);
    }

    /** A note for the writer, a note for ourselves, or both. */
    @Transactional
    public AdminDtos.ProjectDetail addNote(long id, AdminRequests.ProjectNoteForm form, String language) {
        AdminDtos.ProjectRow project = publishing.projectRow(id).orElseThrow(ApiException::notFound);
        if (isBlank(form.note()) && isBlank(form.internalNote())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "note", "required");
        }
        SozPrincipal me = currentUser.require();
        publishing.addEvent(id, "NOTE", null, null, form.note(), form.internalNote(), me.id());
        if (!isBlank(form.note())) {
            publishing.writerOf(id).ifPresent(writer -> notifications.notify(
                    writer.userId(), NotificationService.PROJECT_PHASE, "notification.project.note",
                    Map.of("project", project.title()), id, "/writer/projects/" + id));
        }
        return project(id, language);
    }

    /** Printing without the writer's approval is only for the owner, and only with a reason. */
    private void requireOverride(SozPrincipal me, AdminRequests.PhaseMoveForm form) {
        if (!form.override()) {
            throw ApiException.conflict(ErrorCodes.PROJECT_STATE_INVALID,
                    "Printing waits for the writer's approval");
        }
        if (!Roles.OWNER.equals(me.role())) {
            throw ApiException.forbidden();
        }
        if (isBlank(form.overrideReason())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "overrideReason", "required");
        }
    }

    private void tellWriter(long projectId, String title, String phase, String note) {
        Optional<AdminPublishingRepository.WriterAccount> writer = publishing.writerOf(projectId);
        if (writer.isEmpty()) {
            return;
        }
        AdminPublishingRepository.WriterAccount account = writer.get();
        String language = languages.resolve(account.locale());
        notifications.notify(account.userId(), NotificationService.PROJECT_PHASE,
                "notification.project.phase",
                Map.of("project", title, "phase", phase), projectId, "/writer/projects/" + projectId);
        mails.phaseChanged(account.email(), language, title, phase, note);
    }

    // ---------------------------------------------------------------- manuscripts

    public List<AdminDtos.ManuscriptRow> manuscripts(String status) {
        return publishing.manuscripts(status == null || status.isBlank() ? null : status);
    }

    /**
     * Reading, accepting or declining a manuscript. Accepting may open a project at once, which is
     * how a book usually starts.
     */
    @Transactional
    public List<AdminDtos.ManuscriptRow> decide(long id, AdminRequests.ManuscriptDecision decision) {
        AdminDtos.ManuscriptRow manuscript = publishing.manuscript(id).orElseThrow(ApiException::notFound);
        if (!MANUSCRIPT_STATUSES.contains(decision.status())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "status", "unknown");
        }
        SozPrincipal me = currentUser.require();
        if (!publishing.setManuscriptStatus(id, decision.status(), decision.note(), me.id())) {
            throw ApiException.notFound();
        }
        String language = languages.resolve(manuscript.language());
        if ("ACCEPTED".equals(decision.status())) {
            mails.manuscriptAccepted(manuscript.email(), language, manuscript.name(),
                    manuscript.title(), decision.note());
            if (decision.createProject()) {
                openProjectFor(manuscript, decision, me);
            }
        } else if ("DECLINED".equals(decision.status())) {
            mails.manuscriptDeclined(manuscript.email(), language, manuscript.name(),
                    manuscript.title(), decision.note());
        }
        audit.record(me.id(), me.email(), AuditActions.PROJECT_PHASE, "manuscript", id,
                Map.of("status", decision.status()));
        return manuscripts(null);
    }

    private void openProjectFor(AdminDtos.ManuscriptRow manuscript,
                                AdminRequests.ManuscriptDecision decision, SozPrincipal me) {
        if (decision.authorId() == null) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "authorId", "required");
        }
        long projectId = publishing.insertProject(new AdminRequests.ProjectForm(
                decision.authorId(), null, manuscript.title(),
                languages.resolve(manuscript.language()), null, decision.note()));
        publishing.addEvent(projectId, "NOTE", null, ProjectPhases.INTAKE, null,
                "manuscript:" + manuscript.id(), me.id());
        publishing.linkManuscript(projectId, manuscript.id());
    }

    // ---------------------------------------------------------------- documents

    public List<AdminDtos.DocumentRow> documents(Long projectId, Long authorId) {
        return publishing.documents(projectId, authorId);
    }

    @Transactional
    public List<AdminDtos.DocumentRow> addDocument(AdminRequests.DocumentForm form) {
        if (!DOCUMENT_KINDS.contains(form.kind())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "kind", "unknown");
        }
        if (form.projectId() == null && form.authorId() == null) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "projectId", "required");
        }
        SozPrincipal me = currentUser.require();
        long id = publishing.insertDocument(form, me.id());
        if (form.visibleToAuthor() && form.projectId() != null) {
            publishing.writerOf(form.projectId()).ifPresent(writer -> notifications.notify(
                    writer.userId(), NotificationService.DOCUMENT, "notification.document.shared",
                    Map.of("title", form.title()), form.projectId(), "/writer/documents"));
        }
        audit.record(me.id(), me.email(), AuditActions.PROJECT_PHASE, "document", id,
                Map.of("kind", form.kind(), "visible", form.visibleToAuthor()));
        return documents(form.projectId(), form.authorId());
    }

    @Transactional
    public List<AdminDtos.DocumentRow> setDocumentVisible(long id, boolean visible) {
        publishing.setDocumentVisible(id, visible);
        return documents(null, null);
    }

    // ---------------------------------------------------------------- helpers

    private void checkLanguage(String language) {
        if (!languages.supports(language)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "language", "unknown");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
