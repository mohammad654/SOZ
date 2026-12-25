package nl.sozpublishing.api.finance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import nl.sozpublishing.api.finance.FinanceDtos.AgreementRow;
import nl.sozpublishing.api.finance.FinanceDtos.AuthorOwed;
import nl.sozpublishing.api.finance.FinanceDtos.BookResult;
import nl.sozpublishing.api.finance.FinanceDtos.CostRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceDetail;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceRow;
import nl.sozpublishing.api.finance.FinanceDtos.Overview;
import nl.sozpublishing.api.finance.FinanceDtos.PayoutRow;
import nl.sozpublishing.api.finance.FinanceDtos.SaleRow;
import nl.sozpublishing.api.finance.FinanceDtos.YearReport;
import nl.sozpublishing.api.finance.FinanceRequests.AgreementEndForm;
import nl.sozpublishing.api.finance.FinanceRequests.AgreementForm;
import nl.sozpublishing.api.finance.FinanceRequests.CostForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoicePaymentForm;
import nl.sozpublishing.api.finance.FinanceRequests.ManualSaleForm;
import nl.sozpublishing.api.finance.FinanceRequests.PayoutForm;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/**
 * The finance screens, for the owner only (R7.8). It sits under /owner, where the security rules
 * already allow nobody else (§11).
 */
@RestController
@RequestMapping("/api/v1/owner/finance")
@Validated
@PreAuthorize("hasRole('OWNER')")
public class FinanceController {

    private final FinanceService finance;
    private final InvoiceService invoices;
    private final FinanceExports exports;

    public FinanceController(FinanceService finance, InvoiceService invoices,
                             FinanceExports exports) {
        this.finance = finance;
        this.invoices = invoices;
        this.exports = exports;
    }

    // ---------------------------------------------------------------- overview and books

    @GetMapping("/overview")
    public Overview overview(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                             @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                             @RequestParam(required = false) String lang) {
        return finance.overview(from, to, lang);
    }

    @GetMapping("/books/{id}")
    public BookResult book(@PathVariable @Min(1) long id,
                           @RequestParam(required = false)
                           @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate upTo,
                           @RequestParam(required = false) String lang) {
        return finance.bookResult(id, upTo == null ? LocalDate.now() : upTo, lang);
    }

    @GetMapping("/authors-owed")
    public List<AuthorOwed> authorsOwed(@RequestParam(required = false)
                                        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate upTo) {
        return finance.authorsOwed(upTo == null ? LocalDate.now() : upTo);
    }

    // ---------------------------------------------------------------- agreements

    @GetMapping("/agreements")
    public List<AgreementRow> agreements(@RequestParam(required = false) Long authorId,
                                         @RequestParam(required = false) Long bookId,
                                         @RequestParam(required = false) String lang) {
        return finance.agreements(authorId, bookId, lang);
    }

    @PostMapping("/agreements")
    public List<AgreementRow> addAgreement(@Valid @RequestBody AgreementForm form,
                                           @RequestParam(required = false) String lang) {
        return finance.saveAgreement(form, lang);
    }

    @PostMapping("/agreements/{id}/end")
    public List<AgreementRow> endAgreement(@PathVariable @Min(1) long id,
                                           @Valid @RequestBody AgreementEndForm form,
                                           @RequestParam(required = false) String lang) {
        return finance.endAgreement(id, form, lang);
    }

    // ---------------------------------------------------------------- costs

    @GetMapping("/costs")
    public List<CostRow> costs(@RequestParam(required = false) Long bookId,
                               @RequestParam(required = false) Long projectId,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) String lang) {
        return finance.costs(bookId, projectId, from, to, lang);
    }

    @PostMapping("/costs")
    public List<CostRow> addCost(@Valid @RequestBody CostForm form,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                 @RequestParam(required = false) String lang) {
        return finance.saveCost(null, form, from, to, lang);
    }

    @PutMapping("/costs/{id}")
    public List<CostRow> updateCost(@PathVariable @Min(1) long id,
                                    @Valid @RequestBody CostForm form,
                                    @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                    @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                    @RequestParam(required = false) String lang) {
        return finance.saveCost(id, form, from, to, lang);
    }

    // ---------------------------------------------------------------- sales and payouts

    @GetMapping("/sales")
    public List<SaleRow> sales(@RequestParam(required = false) Long bookId,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) String lang) {
        return finance.sales(bookId, from, to, lang);
    }

    @PostMapping("/sales")
    public List<SaleRow> addSale(@Valid @RequestBody ManualSaleForm form,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                 @RequestParam(required = false) String lang) {
        return finance.addManualSale(form, from, to, lang);
    }

    @GetMapping("/payouts")
    public List<PayoutRow> payouts(@RequestParam(required = false) Long authorId,
                                   @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                   @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                   @RequestParam(required = false) String lang) {
        return finance.payouts(authorId, from, to, lang);
    }

    @PostMapping("/payouts")
    public List<PayoutRow> addPayout(@Valid @RequestBody PayoutForm form,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                     @RequestParam(required = false) String lang) {
        return finance.addPayout(form, from, to, lang);
    }

    // ---------------------------------------------------------------- invoices

    @GetMapping("/invoices")
    public List<InvoiceRow> invoices(@RequestParam(required = false) String status) {
        return invoices.invoices(status);
    }

    @GetMapping("/invoices/{id}")
    public InvoiceDetail invoice(@PathVariable @Min(1) long id) {
        return invoices.invoice(id);
    }

    @PostMapping("/invoices")
    public InvoiceDetail createInvoice(@Valid @RequestBody InvoiceForm form) {
        return invoices.createInvoice(form);
    }

    @PostMapping("/invoices/{id}/sent")
    public InvoiceDetail sendInvoice(@PathVariable @Min(1) long id) {
        return invoices.sendInvoice(id);
    }

    @PostMapping("/invoices/{id}/payments")
    public InvoiceDetail payInvoice(@PathVariable @Min(1) long id,
                                    @Valid @RequestBody InvoicePaymentForm form) {
        return invoices.payInvoice(id, form);
    }

    @PostMapping("/invoices/{id}/credit")
    public InvoiceDetail creditInvoice(@PathVariable @Min(1) long id) {
        return invoices.creditInvoice(id);
    }

    // ---------------------------------------------------------------- reports and exports

    @GetMapping("/years/{year}")
    public YearReport year(@PathVariable @Min(2000) int year) {
        return finance.year(year);
    }

    @GetMapping("/exports/sales")
    public ResponseEntity<byte[]> salesExport(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String lang) {
        return csv("sales-" + from + "-" + to, exports.sales(from, to, lang));
    }

    @GetMapping("/exports/costs")
    public ResponseEntity<byte[]> costsExport(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String lang) {
        return csv("costs-" + from + "-" + to, exports.costs(from, to, lang));
    }

    @GetMapping("/exports/royalties")
    public ResponseEntity<byte[]> royaltiesExport(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate upTo) {
        LocalDate day = upTo == null ? LocalDate.now() : upTo;
        return csv("royalties-" + day, exports.royalties(day));
    }

    @GetMapping("/exports/invoices")
    public ResponseEntity<byte[]> invoicesExport(@RequestParam(required = false) String status) {
        return csv("invoices", exports.invoices(status));
    }

    @GetMapping("/exports/years/{year}")
    public ResponseEntity<byte[]> yearExport(@PathVariable @Min(2000) int year) {
        return csv("year-" + year, exports.year(year));
    }

    private ResponseEntity<byte[]> csv(String name, byte[] body) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"soz-" + name + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(body);
    }
}
