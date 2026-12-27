package nl.sozpublishing.api.finance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What the finance screens send. Every amount is a BigDecimal, never a double (§9.1). */
public final class FinanceRequests {

    private FinanceRequests() {
    }

    /**
     * An agreement between Soz and one writer about one book. When terms change the old agreement
     * gets an end date and a new one starts the next day, so nothing is counted twice (§9.6).
     */
    public record AgreementForm(
            @NotNull Long authorId,
            @NotNull Long bookId,
            @NotBlank @Size(max = 40) String model,
            @DecimalMin("0.00") BigDecimal share,
            @DecimalMin("0.00") BigDecimal amountPerCopy,
            @NotNull @DecimalMin("0.00") BigDecimal advance,
            @NotNull LocalDate startsOn,
            LocalDate endsOn,
            @Size(max = 2000) String note) {
    }

    /** Closing an agreement on a day, so a new one can start after it. */
    public record AgreementEndForm(@NotNull LocalDate endsOn) {
    }

    /** A cost on a book or a project: editing, design, printing, ISBN, promotion and the rest. */
    public record CostForm(
            Long bookId,
            Long projectId,
            @NotBlank @Size(max = 300) String description,
            @NotBlank @Size(max = 40) String category,
            @NotNull @DecimalMin("0.00") BigDecimal amount,
            @DecimalMin("0.00") BigDecimal vatAmount,
            @Size(max = 200) String supplier,
            @NotNull LocalDate incurredOn) {
    }

    /**
     * A sale the owner enters by hand: a bookshop, an event, or a correction. A web order writes
     * its own rows, so those are never entered here.
     */
    public record ManualSaleForm(
            @NotNull Long bookId,
            @NotBlank @Size(max = 20) String channel,
            @NotNull LocalDate soldOn,
            @NotNull Integer quantity,
            @NotNull @DecimalMin("0.00") BigDecimal grossAmount,
            @NotNull @DecimalMin("0.00") BigDecimal vatRate,
            boolean correction,
            @Size(max = 400) String note) {
    }

    /** Money paid to a writer. It lowers what is owed, never what was earned. */
    public record PayoutForm(
            @NotNull Long authorId,
            Long bookId,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull LocalDate paidOn,
            @Size(max = 40) String method,
            @Size(max = 120) String reference,
            @Size(max = 400) String note) {
    }

    /** One line of an invoice. The line total is worked out by the server, never sent. */
    public record InvoiceLineForm(
            @NotBlank @Size(max = 300) String description,
            @NotNull @DecimalMin("0.01") BigDecimal quantity,
            @NotNull @DecimalMin("0.00") BigDecimal unitPrice,
            @NotNull @DecimalMin("0.00") BigDecimal vatRate) {
    }

    /** A new invoice. Its number is taken in the same transaction that saves it (§9.8). */
    public record InvoiceForm(
            @NotBlank @Size(max = 20) String type,
            Long authorId,
            UUID orderId,
            @NotBlank @Size(max = 200) String customerName,
            @Size(max = 500) String customerAddress,
            @Size(max = 200) String customerEmail,
            @NotNull LocalDate issuedOn,
            LocalDate dueOn,
            @Size(max = 2000) String note,
            @NotEmpty List<@Valid InvoiceLineForm> lines) {
    }

    /** Marking an invoice paid, in full or in part. */
    public record InvoicePaymentForm(
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull LocalDate paidOn) {
    }
}
