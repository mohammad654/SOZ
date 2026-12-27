package nl.sozpublishing.api.finance;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What the finance screens receive. The owner sees everything here; nobody else does (R7.8). */
public final class FinanceDtos {

    private FinanceDtos() {
    }

    /** One point of a chart: a label and an amount, so the screen draws without doing sums. */
    public record Point(String label, BigDecimal amount) {
    }

    /**
     * The picture for one period: what came in, what went out, what the writers earned and what is
     * left for Soz, with the open invoices and the amounts still owed beside it.
     */
    public record Overview(
            LocalDate from,
            LocalDate to,
            int copiesSold,
            BigDecimal grossSales,
            BigDecimal vat,
            BigDecimal netSales,
            BigDecimal costs,
            BigDecimal royaltyEarned,
            BigDecimal result,
            BigDecimal invoicesOpen,
            BigDecimal owedToAuthors,
            List<Point> netSalesPerMonth,
            List<Point> resultPerMonth,
            List<BookLine> books) {
    }

    /** A book in the overview: enough to see which titles carry the period. */
    public record BookLine(
            long bookId,
            String title,
            int copies,
            BigDecimal netSales,
            BigDecimal costs,
            BigDecimal royaltyEarned,
            BigDecimal result) {
    }

    /**
     * For one book at any moment: what it cost, what it earned, what the writer is owed and what Soz
     * keeps (R7.7). The share is shown here because this screen is the owner's.
     */
    public record BookResult(
            long bookId,
            String title,
            String slug,
            int stock,
            LocalDate upTo,
            int copiesSold,
            BigDecimal grossSales,
            BigDecimal vat,
            BigDecimal netSales,
            BigDecimal costs,
            BigDecimal royaltyEarned,
            BigDecimal advances,
            BigDecimal paidOut,
            BigDecimal owedToAuthors,
            BigDecimal result,
            List<AgreementRow> agreements,
            List<AuthorRoyaltyLine> authors,
            List<Point> netSalesPerMonth,
            List<CostRow> costRows) {
    }

    /** What one writer earned and is owed on one book. */
    public record AuthorRoyaltyLine(
            long authorId,
            String authorName,
            String model,
            BigDecimal share,
            BigDecimal amountPerCopy,
            BigDecimal advance,
            BigDecimal earned,
            BigDecimal paidOut,
            BigDecimal owed) {
    }

    public record AgreementRow(
            long id,
            long authorId,
            String authorName,
            long bookId,
            String bookTitle,
            String model,
            BigDecimal share,
            BigDecimal amountPerCopy,
            BigDecimal advance,
            LocalDate startsOn,
            LocalDate endsOn,
            String note) {
    }

    public record CostRow(
            long id,
            Long bookId,
            String bookTitle,
            Long projectId,
            String projectTitle,
            String description,
            String category,
            BigDecimal amount,
            BigDecimal vatAmount,
            String supplier,
            LocalDate incurredOn) {
    }

    public record SaleRow(
            long id,
            long bookId,
            String bookTitle,
            String channel,
            UUID orderId,
            String orderNumber,
            LocalDate soldOn,
            int quantity,
            BigDecimal grossAmount,
            BigDecimal vatAmount,
            BigDecimal netAmount,
            boolean correction,
            String note) {
    }

    public record PayoutRow(
            long id,
            long authorId,
            String authorName,
            Long bookId,
            String bookTitle,
            BigDecimal amount,
            LocalDate paidOn,
            String method,
            String reference,
            String note) {
    }

    /** What one writer is owed over all their books, and what has already gone out. */
    public record AuthorOwed(
            long authorId,
            String authorName,
            BigDecimal earned,
            BigDecimal advances,
            BigDecimal paidOut,
            BigDecimal owed) {
    }

    public record InvoiceLineRow(
            long id,
            String description,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal vatRate,
            BigDecimal lineTotal,
            BigDecimal lineVat) {
    }

    public record InvoiceRow(
            long id,
            String number,
            String type,
            String status,
            String customerName,
            LocalDate issuedOn,
            LocalDate dueOn,
            BigDecimal subtotal,
            BigDecimal vatAmount,
            BigDecimal total,
            BigDecimal paidAmount,
            BigDecimal open) {
    }

    /** One invoice with everything the print layout needs (§9.8, D-12 for the layout). */
    public record InvoiceDetail(
            InvoiceRow invoice,
            Long authorId,
            String authorName,
            UUID orderId,
            String orderNumber,
            String customerAddress,
            String customerEmail,
            String note,
            Long creditOfInvoiceId,
            String creditOfNumber,
            List<InvoiceLineRow> lines) {
    }

    /** One month of the year report. */
    public record MonthRow(
            int year,
            int month,
            int copiesSold,
            BigDecimal netSales,
            BigDecimal costs,
            BigDecimal royaltyEarned,
            BigDecimal result) {
    }

    /** A year, month by month, with the year total under it. */
    public record YearReport(int year, List<MonthRow> months, MonthRow total) {
    }
}
