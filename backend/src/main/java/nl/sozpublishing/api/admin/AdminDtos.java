package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.text.LocalizedText;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What the admin screens receive. A text that visitors read in several languages comes back as
 * {@link TextInLanguages}, which also says which languages are still empty, so the editor can show
 * a tab per language and mark what is missing.
 */
public final class AdminDtos {

    private AdminDtos() {
    }

    public record TextInLanguages(Map<String, String> values, List<String> missing) {

        public static TextInLanguages of(LocalizedText text, List<String> languages) {
            return new TextInLanguages(text.values(), text.missing(languages));
        }
    }

    // ---------------------------------------------------------------- dashboard

    public record DashboardCount(String key, int count, String link) {
    }

    /**
     * The whole first screen in one answer, so it cannot render half-filled and the tiles and the
     * lists are two readings of the same rows. Not a single amount of money is in here: what the
     * house earns, costs and owes is the owner's and comes from the finance endpoint (R7.8, §11).
     */
    public record Dashboard(
            List<DashboardCount> work,
            List<DashboardCount> house,
            List<PhaseCount> projectsPerPhase,
            List<StatusCount> ordersByStatus,
            List<DayCount> ordersPerDay,
            List<TopBookRow> topBooks,
            List<StockRow> lowStock,
            List<OrderRow> latestOrders,
            List<ReviewRow> latestReviews) {
    }

    public record PhaseCount(String phase, int count) {
    }

    /** How many orders stand in each status right now: the shop's pipeline, without amounts. */
    public record StatusCount(String status, int count) {
    }

    /** One day of the orders chart. Days without an order are in the list with a zero. */
    public record DayCount(LocalDate day, int count) {
    }

    /** A title that sells, counted in copies. Money per title is finance, so it is not here. */
    public record TopBookRow(long bookId, String slug, String title, int copies) {
    }

    // ---------------------------------------------------------------- catalogue

    public record BookRow(
            long id,
            String slug,
            String title,
            String language,
            String status,
            BigDecimal price,
            BigDecimal salePrice,
            int stock,
            boolean featured,
            LocalDate publishedOn,
            String authors,
            Instant updatedAt) {
    }

    public record BookDetail(
            long id,
            String slug,
            String language,
            TextInLanguages title,
            TextInLanguages subtitle,
            TextInLanguages summaryShort,
            TextInLanguages summaryLong,
            TextInLanguages metaDescription,
            Integer pages,
            String format,
            String binding,
            String isbn,
            LocalDate publishedOn,
            BigDecimal price,
            BigDecimal salePrice,
            BigDecimal vatRate,
            boolean fixedPrice,
            int stock,
            int weightGrams,
            String status,
            boolean featured,
            Long coverFileId,
            Long previewPdfFileId,
            List<Integer> previewPages,
            List<Long> authorIds,
            List<Long> genreIds) {
    }

    public record AuthorRow(
            long id,
            String slug,
            String name,
            String email,
            boolean published,
            int books,
            List<String> languages,
            Instant updatedAt) {
    }

    public record AuthorDetail(
            long id,
            String slug,
            String name,
            Long userId,
            String email,
            Long photoFileId,
            TextInLanguages bio,
            List<String> languages,
            String country,
            String website,
            boolean published,
            String sortName) {
    }

    public record GenreRow(long id, String slug, TextInLanguages name, int sortOrder, int books) {
    }

    public record StockRow(long bookId, String slug, String title, int stock, String status) {
    }

    public record StockMovementRow(
            long id,
            long bookId,
            String title,
            int quantity,
            String reason,
            UUID orderId,
            String note,
            String by,
            Instant createdAt) {
    }

    // ---------------------------------------------------------------- shop

    public record OrderRow(
            UUID id,
            String number,
            String token,
            String status,
            String email,
            String name,
            String country,
            BigDecimal total,
            int items,
            String carrier,
            String trackingCode,
            Instant createdAt) {
    }

    public record OrderItemRow(
            UUID id,
            Long bookId,
            String title,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal) {
    }

    public record PaymentRow(
            long id,
            String provider,
            String providerPaymentId,
            String method,
            String status,
            BigDecimal amount,
            Instant createdAt) {
    }

    public record OrderDetail(
            OrderRow order,
            String addressLine1,
            String addressLine2,
            String postalCode,
            String city,
            String phone,
            String note,
            String language,
            BigDecimal itemsTotal,
            BigDecimal shippingAmount,
            BigDecimal discountAmount,
            BigDecimal vatAmount,
            String discountCode,
            Instant quoteExpiresAt,
            Instant paymentDueAt,
            Instant paidAt,
            Instant shippedAt,
            Instant deliveredAt,
            Instant refundedAt,
            List<OrderItemRow> lines,
            List<PaymentRow> payments,
            List<String> nextStatuses) {
    }

    public record DiscountRow(
            long id,
            String code,
            BigDecimal percentage,
            LocalDate startsOn,
            LocalDate endsOn,
            Integer maxUses,
            int usedCount,
            boolean active) {
    }

    public record ShippingRow(
            long id,
            String zone,
            List<String> countries,
            int maxWeightGrams,
            BigDecimal amount,
            String deliveryDays,
            boolean toConfirm,
            int sortOrder) {
    }

    public record WithdrawalRow(
            long id,
            UUID orderId,
            String orderNumber,
            String email,
            String reason,
            Instant confirmedAt,
            Instant handledAt,
            String note) {
    }

    // ---------------------------------------------------------------- publishing

    public record ProjectRow(
            long id,
            String title,
            String authorName,
            long authorId,
            String language,
            String phase,
            int progress,
            Instant phaseChangedAt,
            boolean waitingForApproval,
            boolean approved,
            LocalDate expectedPublication) {
    }

    public record ProjectEventRow(
            long id,
            String kind,
            String fromPhase,
            String toPhase,
            String note,
            String internalNote,
            String by,
            Instant createdAt) {
    }

    public record ProjectDetail(
            ProjectRow project,
            Long bookId,
            String bookTitle,
            Long manuscriptId,
            String internalNote,
            Instant approvalAskedAt,
            Instant approvedAt,
            Instant changesAskedAt,
            List<ProjectEventRow> history,
            List<DocumentRow> documents) {
    }

    public record ManuscriptRow(
            long id,
            String name,
            String email,
            String phone,
            String title,
            String genre,
            String summary,
            String language,
            String status,
            Long fileId,
            String note,
            Instant createdAt,
            Instant handledAt,
            Long projectId) {
    }

    public record DocumentRow(
            long id,
            String title,
            String kind,
            Long projectId,
            String projectTitle,
            Long authorId,
            String authorName,
            long fileId,
            String fileName,
            long sizeBytes,
            boolean visibleToAuthor,
            Instant createdAt) {
    }

    // ---------------------------------------------------------------- content

    public record PostRow(
            long id,
            String slug,
            String title,
            String type,
            String status,
            Instant eventAt,
            Instant publishedAt,
            List<String> missingLanguages) {
    }

    public record PostDetail(
            long id,
            String slug,
            String type,
            TextInLanguages title,
            TextInLanguages intro,
            TextInLanguages body,
            Instant eventAt,
            Instant eventEndAt,
            String place,
            Long bookId,
            Long authorId,
            Long imageFileId,
            String status,
            Instant publishedAt) {
    }

    public record PageRow(
            long id,
            String slug,
            String title,
            String status,
            boolean legal,
            boolean concept,
            List<String> missingLanguages,
            Instant updatedAt) {
    }

    public record PageDetail(
            long id,
            String slug,
            TextInLanguages title,
            TextInLanguages body,
            boolean legal,
            boolean concept,
            String status,
            Instant updatedAt) {
    }

    public record MessageRow(
            long id,
            String name,
            String email,
            String phone,
            String subject,
            String message,
            String kind,
            String locale,
            Instant createdAt,
            Instant handledAt,
            String handledBy) {
    }

    public record ReviewRow(
            long id,
            long bookId,
            String bookTitle,
            String bookSlug,
            String reader,
            int rating,
            String title,
            String body,
            String status,
            Instant createdAt) {
    }

    public record SubscriberRow(
            long id,
            String email,
            String name,
            String locale,
            boolean wantsBooks,
            boolean wantsEvents,
            boolean wantsOffers,
            boolean confirmed,
            boolean unsubscribed,
            Instant createdAt) {
    }

    public record FileRow(
            long id,
            String originalName,
            String contentType,
            long sizeBytes,
            String visibility,
            Instant createdAt) {
    }

    // ---------------------------------------------------------------- owner

    public record UserRow(
            long id,
            String email,
            String role,
            boolean enabled,
            boolean emailVerified,
            String firstName,
            String lastName,
            String locale,
            Long authorId,
            Instant lastSignInAt,
            Instant createdAt) {
    }

    public record AuditRow(
            long id,
            Instant at,
            Long actorUserId,
            String actorEmail,
            String action,
            String entityType,
            Long entityId,
            Map<String, Object> detail) {
    }
}
