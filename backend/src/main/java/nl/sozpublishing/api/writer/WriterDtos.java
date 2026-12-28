package nl.sozpublishing.api.writer;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * What the writer portal sends to the browser. By D-07 none of these records holds a cost, a
 * profit, a publisher's share or a percentage: a writer sees copies, stock and amounts.
 */
public final class WriterDtos {

    private WriterDtos() {
    }

    public record Overview(
            String authorName,
            boolean linkedToAuthor,
            int projects,
            int waitingForMyApproval,
            int unreadNotifications,
            int copiesSold,
            BigDecimal royaltyOpen,
            ProjectSummary latestProject) {
    }

    public record ProjectSummary(
            UUID id,
            String title,
            String language,
            String phase,
            int step,
            int steps,
            int progress,
            Instant phaseChangedAt,
            LocalDate expectedPublication,
            boolean waitingForApproval,
            Instant approvedAt,
            Instant changesAskedAt,
            String bookSlug) {
    }

    public record ProjectEventView(
            UUID id,
            String kind,
            String fromPhase,
            String toPhase,
            String note,
            boolean byMe,
            Instant createdAt) {
    }

    public record ProjectDetail(
            ProjectSummary project,
            List<ProjectEventView> history,
            List<DocumentView> documents) {
    }

    public record MonthRow(
            String month,
            int copies,
            BigDecimal netSales,
            BigDecimal royalty) {
    }

    public record BookSales(
            UUID bookId,
            String slug,
            String title,
            String status,
            int copies,
            BigDecimal netSales,
            int stock,
            List<MonthRow> months) {
    }

    public record SalesOverview(
            int copies,
            BigDecimal netSales,
            int stock,
            List<BookSales> books) {
    }

    public record RoyaltyLine(
            UUID bookId,
            String title,
            int copies,
            BigDecimal netSales,
            BigDecimal earned,
            BigDecimal advance,
            BigDecimal paid,
            BigDecimal open,
            boolean hasAgreement) {
    }

    public record RoyaltyOverview(
            BigDecimal earned,
            BigDecimal advance,
            BigDecimal paid,
            BigDecimal open,
            List<RoyaltyLine> books) {
    }

    public record DocumentView(
            UUID id,
            String title,
            String kind,
            UUID projectId,
            String projectTitle,
            String fileName,
            long sizeBytes,
            Instant createdAt) {
    }
}
