package nl.sozpublishing.api.writer;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.config.TimeConfig;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.common.storage.FileStorage;
import nl.sozpublishing.api.common.storage.StoredFile;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.finance.BookRoyalty;
import nl.sozpublishing.api.finance.RoyaltyCalculator;
import nl.sozpublishing.api.finance.RoyaltyService;
import nl.sozpublishing.api.publishing.NotificationService;
import nl.sozpublishing.api.publishing.NotificationView;
import nl.sozpublishing.api.publishing.ProjectPhases;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * The writer portal (R6.1). A writer sees their own projects, their own sales and their own
 * royalties. By D-07 no answer from this service holds a cost, a profit, a publisher's share or a
 * percentage: it gives copies, stock and amounts in euros.
 */
@Service
public class WriterService {

    /** How many months of sales the portal shows at once. */
    private static final int MONTHS_SHOWN = 12;

    private final WriterRepository writers;
    private final RoyaltyService royalties;
    private final NotificationService notifications;
    private final WriterMails mails;
    private final FileStorage files;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Languages languages;
    private final PublicIds publicIds;

    public WriterService(WriterRepository writers, RoyaltyService royalties,
                         NotificationService notifications, WriterMails mails, FileStorage files,
                         AuditService audit, CurrentUser currentUser, Languages languages,
                         PublicIds publicIds) {
        this.writers = writers;
        this.royalties = royalties;
        this.notifications = notifications;
        this.mails = mails;
        this.files = files;
        this.audit = audit;
        this.currentUser = currentUser;
        this.languages = languages;
        this.publicIds = publicIds;
    }

    // ---------------------------------------------------------------- overview

    public WriterDtos.Overview overview(String language) {
        SozPrincipal me = currentUser.require();
        Optional<WriterRepository.Author> author = writers.findAuthor(me.id());
        if (author.isEmpty()) {
            return new WriterDtos.Overview(null, false, 0, 0,
                    notifications.unreadCount(me.id()), 0, Money.ZERO, null);
        }
        WriterRepository.Author writer = author.get();
        List<WriterDtos.ProjectSummary> projects = writers.projects(writer.id());
        WriterDtos.RoyaltyOverview royalty = royaltyOverview(writer.id(), languages.resolve(language));
        int copies = royalty.books().stream().mapToInt(WriterDtos.RoyaltyLine::copies).sum();
        return new WriterDtos.Overview(
                writer.name(),
                true,
                projects.size(),
                writers.projectsWaitingForApproval(writer.id()),
                notifications.unreadCount(me.id()),
                copies,
                royalty.open(),
                projects.isEmpty() ? null : projects.getFirst());
    }

    // ---------------------------------------------------------------- projects

    public List<WriterDtos.ProjectSummary> projects() {
        return author().map(writer -> writers.projects(writer.id())).orElseGet(List::of);
    }

    public WriterDtos.ProjectDetail project(UUID publicId) {
        long projectId = publicIds.require("projects", publicId);
        SozPrincipal me = currentUser.require();
        WriterRepository.Author writer = author().orElseThrow(ApiException::notFound);
        WriterDtos.ProjectSummary project = writers.project(writer.id(), projectId)
                .orElseThrow(ApiException::notFound);
        return new WriterDtos.ProjectDetail(
                project,
                writers.history(writer.id(), projectId, me.id()),
                writers.documents(writer.id(), projectId));
    }

    /**
     * The answer in AUTHOR_APPROVAL. Asking for changes without saying what should change helps
     * nobody, so a comment is asked for. Printing cannot start before this answer (§10).
     */
    @Transactional
    public WriterDtos.ProjectDetail decide(UUID publicId, WriterRequests.Decision decision) {
        long projectId = publicIds.require("projects", publicId);
        SozPrincipal me = currentUser.require();
        WriterRepository.Author writer = author().orElseThrow(ApiException::notFound);
        WriterDtos.ProjectSummary project = writers.project(writer.id(), projectId)
                .orElseThrow(ApiException::notFound);

        boolean approve = Boolean.TRUE.equals(decision.approve());
        if (!approve && (decision.comment() == null || decision.comment().isBlank())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "comment", "required");
        }
        if (!ProjectPhases.AUTHOR_APPROVAL.equals(project.phase())) {
            throw ApiException.conflict(ErrorCodes.PROJECT_STATE_INVALID,
                    "The project is not waiting for an answer from the writer");
        }
        if (writers.saveDecision(writer.id(), projectId, approve) == 0) {
            throw ApiException.conflict(ErrorCodes.PROJECT_STATE_INVALID,
                    "The project is not waiting for an answer from the writer");
        }

        writers.addEvent(projectId, approve ? "APPROVAL" : "CHANGES_ASKED", decision.comment(), me.id());
        mails.decisionSaved(me.email(), languages.resolve(me.locale()), project.title(), approve);
        mails.decisionNotice(writer.name(), project.title(), approve, decision.comment());
        notifications.notify(me.id(), NotificationService.PROJECT_APPROVAL,
                approve ? "notification.project.approved" : "notification.project.changesAsked",
                Map.of("title", project.title()), projectId, "/writer/projects/" + publicId);
        audit.record(me.id(), me.email(), AuditActions.PROJECT_PHASE, "project", projectId,
                Map.of("answer", approve ? "approved" : "changes-asked"));
        return project(publicId);
    }

    // ---------------------------------------------------------------- sales and royalties

    /** Copies sold and what is left in stock, per book and per month (R6.1). */
    public WriterDtos.SalesOverview sales(String language) {
        Optional<WriterRepository.Author> author = author();
        if (author.isEmpty()) {
            return new WriterDtos.SalesOverview(0, Money.ZERO, 0, List.of());
        }
        long authorId = author.get().id();
        LocalDate today = LocalDate.now(TimeConfig.DUTCH_ZONE);
        LocalDate from = YearMonth.from(today).minusMonths(MONTHS_SHOWN - 1L).atDay(1);

        List<WriterDtos.BookSales> books = new ArrayList<>();
        int copies = 0;
        int stock = 0;
        BigDecimal net = Money.ZERO;
        for (WriterRepository.Book book : writers.books(authorId, languages.resolve(language))) {
            BookRoyalty royalty = royalties.forBook(authorId, book.id(), today);
            List<WriterDtos.MonthRow> months = royalties.months(authorId, book.id(), from, today).stream()
                    .map(this::toMonthRow)
                    .toList();
            books.add(new WriterDtos.BookSales(book.publicId(), book.slug(), book.title(), book.status(),
                    royalty.copies(), royalty.netSales(), book.stock(), months));
            copies += royalty.copies();
            stock += book.stock();
            net = net.add(royalty.netSales());
        }
        return new WriterDtos.SalesOverview(copies, Money.cents(net), stock, books);
    }

    /** Royalty earned, paid and still open, per book and in total (R6.1, D-07). */
    public WriterDtos.RoyaltyOverview royalties(String language) {
        return author()
                .map(writer -> royaltyOverview(writer.id(), languages.resolve(language)))
                .orElseGet(() -> new WriterDtos.RoyaltyOverview(
                        Money.ZERO, Money.ZERO, Money.ZERO, Money.ZERO, List.of()));
    }

    private WriterDtos.RoyaltyOverview royaltyOverview(long authorId, String language) {
        LocalDate today = LocalDate.now(TimeConfig.DUTCH_ZONE);
        List<WriterDtos.RoyaltyLine> lines = new ArrayList<>();
        BigDecimal earned = Money.ZERO;
        BigDecimal advance = Money.ZERO;
        BigDecimal open = Money.ZERO;
        for (WriterRepository.Book book : writers.books(authorId, language)) {
            BookRoyalty royalty = royalties.forBook(authorId, book.id(), today);
            lines.add(new WriterDtos.RoyaltyLine(
                    book.publicId(), book.title(), royalty.copies(), royalty.netSales(),
                    royalty.earned(), royalty.advance(), royalty.paidOut(), royalty.owed(),
                    royalty.hasAgreement()));
            earned = earned.add(royalty.earned());
            advance = advance.add(royalty.advance());
            open = open.add(royalty.owed());
        }
        BigDecimal paid = royalties.paidOutToAuthor(authorId, today);
        return new WriterDtos.RoyaltyOverview(
                Money.cents(earned), Money.cents(advance), paid, Money.cents(open), lines);
    }

    // ---------------------------------------------------------------- documents

    public List<WriterDtos.DocumentView> documents(UUID project) {
        Long projectId = publicIds.optional("projects", project);
        WriterRepository.Author writer = author().orElse(null);
        if (writer == null) {
            // No work of one's own, so a named project is certainly somebody else's: the same 404
            // that GET /writer/projects/{id} gives, never a 200 that says the project exists.
            if (project != null) {
                throw ApiException.notFound();
            }
            return List.of();
        }
        // A project of somebody else is not an empty list but a 404: a well formed id of another
        // writer's project must tell the asker nothing, not even that it exists (§11).
        if (projectId != null && writers.project(writer.id(), projectId).isEmpty()) {
            throw ApiException.notFound();
        }
        return writers.documents(writer.id(), projectId);
    }

    /** A contract or proof, if staff shared it with this writer and with nobody else's project. */
    public StoredFile documentFile(UUID documentPublicId) {
        WriterRepository.Author writer = author().orElseThrow(ApiException::notFound);
        long fileId = writers.documentFileId(writer.id(), documentPublicId)
                .orElseThrow(ApiException::notFound);
        return files.get(fileId);
    }

    public byte[] read(StoredFile file) {
        return files.read(file);
    }

    // ---------------------------------------------------------------- notifications

    public PagedResult<NotificationView> notifications(PageQuery query) {
        return notifications.list(currentUser.requireId(), query);
    }

    public void markNotificationRead(UUID id) {
        notifications.markRead(currentUser.requireId(), id);
    }

    public void markAllNotificationsRead() {
        notifications.markAllRead(currentUser.requireId());
    }

    // ---------------------------------------------------------------- helpers

    private Optional<WriterRepository.Author> author() {
        return writers.findAuthor(currentUser.requireId());
    }

    private WriterDtos.MonthRow toMonthRow(RoyaltyCalculator.MonthlyRoyalty month) {
        return new WriterDtos.MonthRow(
                month.month().toString(), month.copies(), month.netSales(), month.royalty());
    }
}
