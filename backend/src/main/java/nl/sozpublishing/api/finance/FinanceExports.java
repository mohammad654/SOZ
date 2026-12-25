package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.export.CsvFile;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.finance.FinanceDtos.AuthorOwed;
import nl.sozpublishing.api.finance.FinanceDtos.CostRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceRow;
import nl.sozpublishing.api.finance.FinanceDtos.MonthRow;
import nl.sozpublishing.api.finance.FinanceDtos.SaleRow;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Map;

/**
 * The exports for the bookkeeper (R7.5). Every file is a {@link CsvFile}, so the separator, the
 * decimal sign, the byte order mark and the formula escaping are decided in one place (§9.9).
 */
@Service
public class FinanceExports {

    private final FinanceService finance;
    private final InvoiceService invoices;
    private final AuditService audit;
    private final CurrentUser currentUser;

    public FinanceExports(FinanceService finance, InvoiceService invoices, AuditService audit,
                          CurrentUser currentUser) {
        this.finance = finance;
        this.invoices = invoices;
        this.audit = audit;
        this.currentUser = currentUser;
    }

    public byte[] sales(LocalDate from, LocalDate to, String language) {
        CsvFile csv = new CsvFile("date", "book", "channel", "order", "quantity", "gross", "vat",
                "net", "correction", "note");
        for (SaleRow row : finance.sales(null, from, to, language)) {
            csv.row(row.soldOn(), row.bookTitle(), row.channel(), row.orderNumber(), row.quantity(),
                    row.grossAmount(), row.vatAmount(), row.netAmount(), row.correction(), row.note());
        }
        return downloaded("sales", from, to, csv);
    }

    public byte[] costs(LocalDate from, LocalDate to, String language) {
        CsvFile csv = new CsvFile("date", "book", "project", "description", "category", "amount",
                "vat", "supplier");
        for (CostRow row : finance.costs(null, null, from, to, language)) {
            csv.row(row.incurredOn(), row.bookTitle(), row.projectTitle(), row.description(),
                    row.category(), row.amount(), row.vatAmount(), row.supplier());
        }
        return downloaded("costs", from, to, csv);
    }

    public byte[] royalties(LocalDate upTo) {
        CsvFile csv = new CsvFile("author", "earned", "advances", "paid out", "owed");
        for (AuthorOwed row : finance.authorsOwed(upTo)) {
            csv.row(row.authorName(), row.earned(), row.advances(), row.paidOut(), row.owed());
        }
        return downloaded("royalties", upTo, upTo, csv);
    }

    public byte[] invoices(String status) {
        CsvFile csv = new CsvFile("number", "type", "status", "customer", "issued on", "due on",
                "subtotal", "vat", "total", "paid", "open");
        for (InvoiceRow row : invoices.invoices(status)) {
            csv.row(row.number(), row.type(), row.status(), row.customerName(), row.issuedOn(),
                    row.dueOn(), row.subtotal(), row.vatAmount(), row.total(), row.paidAmount(),
                    row.open());
        }
        return downloaded("invoices", LocalDate.now(), LocalDate.now(), csv);
    }

    /** The year report as the bookkeeper reads it: one row per month and the total under it. */
    public byte[] year(int year) {
        CsvFile csv = new CsvFile("year", "month", "copies", "net sales", "costs", "royalties",
                "result");
        FinanceDtos.YearReport report = finance.year(year);
        for (MonthRow row : report.months()) {
            csv.row(row.year(), row.month(), row.copiesSold(), row.netSales(), row.costs(),
                    row.royaltyEarned(), row.result());
        }
        MonthRow total = report.total();
        csv.row(total.year(), "total", total.copiesSold(), total.netSales(), total.costs(),
                total.royaltyEarned(), total.result());
        return downloaded("year-" + year, LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31), csv);
    }

    private byte[] downloaded(String kind, LocalDate from, LocalDate to, CsvFile csv) {
        audit.record(currentUser.idOrNull(), currentUser.emailOrNull(),
                AuditActions.EXPORT_DOWNLOADED, "export", null,
                Map.of("kind", kind, "from", from.toString(), "to", to.toString()));
        return csv.bytes();
    }
}
