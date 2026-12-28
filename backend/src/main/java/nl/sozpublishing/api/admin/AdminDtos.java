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
    public record TopBookRow(UUID bookId, String slug, String title, int copies) {
    }

    // ---------------------------------------------------------------- catalogue

    public record BookRow(
            UUID id,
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
            UUID id,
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
            UUID coverFileId,
            UUID previewPdfFileId,
            List<Integer> previewPages,
            List<UUID> authorIds,
            List<UUID> genreIds) {
    }

    public record AuthorRow(
            UUID id,
            String slug,
            String name,
            String email,
            boolean published,
            int books,
            List<String> languages,
            Instant updatedAt) {
    }

    public record AuthorDetail(
            UUID id,
            String slug,
            String name,
            UUID userId,
            String email,
            UUID photoFileId,
            TextInLanguages bio,
            List<String> languages,
            String country,
            String website,
            boolean published,
            String sortName) {
    }

    public record GenreRow(UUID id, String slug, TextInLanguages name, int sortOrder, int books) {
    }

    public record StockRow(UUID bookId, String slug, String title, int stock, String status) {
    }

    public record StockMovementRow(
            UUID id,
            UUID bookId,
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
            UUID bookId,
            String title,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal) {
    }

    public record PaymentRow(
            UUID id,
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
            UUID id,
            String code,
            BigDecimal percentage,
            LocalDate startsOn,
            LocalDate endsOn,
            Integer maxUses,
            int usedCount,
            boolean active) {
    }

    public record ShippingRow(
            UUID id,
            String zone,
            List<String> countries,
            int maxWeightGrams,
            BigDecimal amount,
            String deliveryDays,
            boolean toConfirm,
            int sortOrder) {
    }

    public record WithdrawalRow(
            UUID id,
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
            UUID id,
            String title,
            String authorName,
            UUID authorId,
            String language,
            String phase,
            int progress,
            Instant phaseChangedAt,
            boolean waitingForApproval,
            boolean approved,
            LocalDate expectedPublication) {
    }

    public record ProjectEventRow(
            UUID id,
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
            UUID bookId,
            String bookTitle,
            UUID manuscriptId,
            String internalNote,
            Instant approvalAskedAt,
            Instant approvedAt,
            Instant changesAskedAt,
            List<ProjectEventRow> history,
            List<DocumentRow> documents) {
    }

    public record ManuscriptRow(
            UUID id,
            String name,
            String email,
            String phone,
            String title,
            String genre,
            String summary,
            String language,
            String status,
            UUID fileId,
            String note,
            Instant createdAt,
            Instant handledAt,
            UUID projectId) {
    }

    public record DocumentRow(
            UUID id,
            String title,
            String kind,
            UUID projectId,
            String projectTitle,
            UUID authorId,
            String authorName,
            UUID fileId,
            String fileName,
            long sizeBytes,
            boolean visibleToAuthor,
            Instant createdAt) {
    }

    // ---------------------------------------------------------------- content

    public record PostRow(
            UUID id,
            String slug,
            String title,
            String type,
            String status,
            Instant eventAt,
            Instant publishedAt,
            List<String> missingLanguages) {
    }

    public record PostDetail(
            UUID id,
            String slug,
            String type,
            TextInLanguages title,
            TextInLanguages intro,
            TextInLanguages body,
            Instant eventAt,
            Instant eventEndAt,
            String place,
            UUID bookId,
            UUID authorId,
            UUID imageFileId,
            String status,
            Instant publishedAt) {
    }

    public record PageRow(
            UUID id,
            String slug,
            String title,
            String status,
            boolean legal,
            boolean concept,
            List<String> missingLanguages,
            Instant updatedAt) {
    }

    public record PageDetail(
            UUID id,
            String slug,
            TextInLanguages title,
            TextInLanguages body,
            boolean legal,
            boolean concept,
            String status,
            Instant updatedAt) {
    }

    public record MessageRow(
            UUID id,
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
            UUID id,
            UUID bookId,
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
            UUID id,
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
            UUID id,
            String originalName,
            String contentType,
            long sizeBytes,
            String visibility,
            Instant createdAt) {
    }

    // ---------------------------------------------------------------- owner

    public record UserRow(
            UUID id,
            String email,
            String role,
            boolean enabled,
            boolean emailVerified,
            String firstName,
            String lastName,
            String locale,
            UUID authorId,
            Instant lastSignInAt,
            Instant createdAt) {
    }

    public record AuditRow(
            UUID id,
            Instant at,
            UUID actorUserId,
            String actorEmail,
            String action,
            String entityType,
            UUID entityId,
            Map<String, Object> detail) {

        /** The same row with the record it names given its random id. */
        public AuditRow about(UUID entity) {
            return new AuditRow(id, at, actorUserId, actorEmail, action, entityType, entity, detail);
        }
    }
}
