package nl.sozpublishing.api.admin;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Everything staff and the owner may send. A text in several languages arrives as a map from
 * language to text; the service keeps only the languages the site knows.
 */
public final class AdminRequests {

    /** A slug is what the address bar shows, so it holds lower-case letters, digits and hyphens. */
    public static final String SLUG_PATTERN = "^[a-z0-9]+(?:-[a-z0-9]+)*$";

    private AdminRequests() {
    }

    public record BookForm(
            @NotBlank @Size(max = 160) @Pattern(regexp = SLUG_PATTERN) String slug,
            @NotBlank @Size(max = 8) String language,
            @NotNull Map<String, String> title,
            Map<String, String> subtitle,
            Map<String, String> summaryShort,
            Map<String, String> summaryLong,
            Map<String, String> metaDescription,
            @Min(1) Integer pages,
            @Size(max = 80) String format,
            @Size(max = 20) String binding,
            @Size(max = 20) String isbn,
            LocalDate publishedOn,
            @NotNull @DecimalMin("0.00") BigDecimal price,
            @DecimalMin("0.00") BigDecimal salePrice,
            @NotNull @DecimalMin("0.00") BigDecimal vatRate,
            boolean fixedPrice,
            @Min(1) int weightGrams,
            @NotBlank String status,
            boolean featured,
            UUID coverFileId,
            UUID previewPdfFileId,
            @NotNull List<@NotNull UUID> authorIds,
            List<@NotNull UUID> genreIds) {
    }

    /** Stock only ever changes through a movement with a reason (§13, phase 10). */
    public record StockMovementForm(
            @NotNull UUID bookId,
            @NotNull Integer quantity,
            @NotBlank String reason,
            @Size(max = 400) String note) {
    }

    public record PreviewForm(@NotNull List<@NotNull Integer> pageNumbers) {
    }

    /** The one field a row on the books list may change: the status of the book. */
    public record BookStatusForm(@NotBlank String status) {
    }

    public record AuthorForm(
            @NotBlank @Size(max = 160) @Pattern(regexp = SLUG_PATTERN) String slug,
            @NotBlank @Size(max = 200) String name,
            UUID userId,
            UUID photoFileId,
            Map<String, String> bio,
            List<@NotBlank String> languages,
            @Size(max = 2) String country,
            @Size(max = 300) String website,
            boolean published,
            @Size(max = 200) String sortName) {
    }

    public record GenreForm(
            @NotBlank @Size(max = 160) @Pattern(regexp = SLUG_PATTERN) String slug,
            @NotNull Map<String, String> name,
            int sortOrder) {
    }

    public record OrderStatusForm(
            @NotBlank String status,
            @Size(max = 400) String note) {
    }

    public record TrackingForm(
            @NotBlank @Size(max = 80) String carrier,
            @NotBlank @Size(max = 120) String trackingCode) {
    }

    public record RefundForm(@Size(max = 400) String note) {
    }

    public record ProjectForm(
            @NotNull UUID authorId,
            UUID bookId,
            @NotBlank @Size(max = 300) String title,
            @NotBlank @Size(max = 8) String language,
            LocalDate expectedPublication,
            @Size(max = 4000) String internalNote) {
    }

    /**
     * Moving a project forward or back. Printing cannot start without the writer's approval; the
     * owner may override that, and then a reason is required and the override is logged (§10).
     */
    public record PhaseMoveForm(
            @NotBlank String phase,
            @Size(max = 4000) String note,
            @Size(max = 4000) String internalNote,
            boolean override,
            @Size(max = 400) String overrideReason) {
    }

    public record ProjectNoteForm(
            @Size(max = 4000) String note,
            @Size(max = 4000) String internalNote) {
    }

    public record ManuscriptDecision(
            @NotBlank String status,
            @Size(max = 4000) String note,
            boolean createProject,
            UUID authorId) {
    }

    public record DocumentForm(
            UUID projectId,
            UUID authorId,
            @NotNull UUID fileId,
            @NotBlank @Size(max = 300) String title,
            @NotBlank String kind,
            boolean visibleToAuthor) {
    }

    public record PostForm(
            @NotBlank @Size(max = 160) @Pattern(regexp = SLUG_PATTERN) String slug,
            @NotBlank String type,
            @NotNull Map<String, String> title,
            Map<String, String> intro,
            Map<String, String> body,
            Instant eventAt,
            Instant eventEndAt,
            @Size(max = 300) String place,
            UUID bookId,
            UUID authorId,
            UUID imageFileId,
            @NotBlank String status) {
    }

    public record PageForm(
            @NotBlank @Size(max = 160) @Pattern(regexp = SLUG_PATTERN) String slug,
            @NotNull Map<String, String> title,
            Map<String, String> body,
            boolean legal,
            boolean concept,
            @NotBlank String status) {
    }

    public record MessageHandledForm(@Size(max = 4000) String note) {
    }

    public record ReviewDecisionForm(
            @NotNull Boolean approve,
            @Size(max = 400) String reason) {
    }

    public record DiscountForm(
            @NotBlank @Size(max = 40) String code,
            @NotNull @DecimalMin("0.01") BigDecimal percentage,
            LocalDate startsOn,
            LocalDate endsOn,
            @Min(1) Integer maxUses,
            boolean active) {
    }

    public record ShippingForm(
            @NotBlank @Size(max = 40) String zone,
            @NotNull List<@NotBlank String> countries,
            @Min(1) int maxWeightGrams,
            @NotNull @DecimalMin("0.00") BigDecimal amount,
            @Size(max = 80) String deliveryDays,
            boolean toConfirm,
            int sortOrder) {
    }

    public record RoleForm(@NotBlank String role) {
    }

    public record EnabledForm(@NotNull Boolean enabled) {
    }
}
