package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.config.TimeConfig;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.shop.OrderRepository;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceDetail;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceLineRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceRow;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceLineForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoicePaymentForm;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Invoices and credit invoices, for the owner only (R7.8). A sent invoice is never changed: it is
 * credited and replaced (§9.8). Every amount goes through {@link Money} once, so the line totals,
 * the VAT and the total always agree to the cent.
 */
@Service
public class InvoiceService {

    private static final Set<String> INVOICE_TYPES = Set.of("SALE", "ROYALTY");

    /** No screen shows more than this; the CSV export is the way to take a whole year. */
    private static final int MOST_ON_A_SCREEN = 500;

    private final InvoiceRepository repository;
    private final OrderRepository orders;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final PublicIds publicIds;

    public InvoiceService(InvoiceRepository repository, OrderRepository orders, AuditService audit,
                          CurrentUser currentUser, PublicIds publicIds) {
        this.repository = repository;
        this.orders = orders;
        this.audit = audit;
        this.currentUser = currentUser;
        this.publicIds = publicIds;
    }

    public List<InvoiceRow> invoices(String status) {
        return repository.invoiceRows(status, MOST_ON_A_SCREEN);
    }

    public InvoiceDetail invoice(UUID publicId) {
        return invoiceById(publicIds.require("invoices", publicId));
    }

    private InvoiceDetail invoiceById(long id) {
        InvoiceDetail detail = repository.invoice(id);
        if (detail == null) {
            throw ApiException.notFound();
        }
        return detail;
    }

    /** A new invoice. The number is taken inside the same transaction that saves it (§9.8). */
    @Transactional
    public InvoiceDetail createInvoice(InvoiceForm form) {
        if (!INVOICE_TYPES.contains(form.type())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "type", "unknown");
        }
        long id = saveInvoice(form, null);
        InvoiceDetail detail = invoiceById(id);
        record(AuditActions.INVOICE_ISSUED, id,
                Map.of("number", detail.invoice().number(), "total",
                        detail.invoice().total().toPlainString()));
        return detail;
    }

    /** Puts the lines through {@link Money} once each and stores the invoice with its totals. */
    private long saveInvoice(InvoiceForm form, Long creditOfInvoiceId) {
        List<BigDecimal[]> amounts = new ArrayList<>();
        BigDecimal subtotal = Money.ZERO;
        BigDecimal vat = Money.ZERO;
        for (InvoiceLineForm line : form.lines()) {
            BigDecimal lineTotal = Money.cents(line.quantity().multiply(line.unitPrice()));
            BigDecimal lineVat = Money.percentageOf(lineTotal, line.vatRate());
            amounts.add(new BigDecimal[] {lineTotal, lineVat});
            subtotal = subtotal.add(lineTotal);
            vat = vat.add(lineVat);
        }
        BigDecimal total = Money.cents(subtotal.add(vat));
        return repository.insertInvoice(form, amounts, Money.cents(subtotal), Money.cents(vat),
                total, publicIds.optional("authors", form.authorId()), orderIdOf(form.orderId()),
                creditOfInvoiceId, currentUser.idOrNull());
    }

    /**
     * An invoice may hang on an order. The form names it by its random id, which is looked up
     * once here; an id that belongs to no order is refused instead of quietly becoming nothing.
     */
    private Long orderIdOf(UUID publicId) {
        if (publicId == null) {
            return null;
        }
        return orders.idOfPublicId(publicId)
                .orElseThrow(() -> ApiException.field(ErrorCodes.VALIDATION_FAILED, "orderId", "unknown"));
    }

    public InvoiceDetail sendInvoice(UUID publicId) {
        long id = publicIds.require("invoices", publicId);
        if (repository.markInvoiceSent(id) == 0) {
            throw ApiException.conflict(ErrorCodes.INVOICE_SENT, "This invoice was already sent.");
        }
        return invoiceById(id);
    }

    public InvoiceDetail payInvoice(UUID publicId, InvoicePaymentForm form) {
        long id = publicIds.require("invoices", publicId);
        Instant paidAt = form.paidOn().atStartOfDay(TimeConfig.DUTCH_ZONE).toInstant();
        if (repository.addInvoicePayment(id, Money.cents(form.amount()), paidAt) == 0) {
            throw ApiException.conflict(ErrorCodes.INVOICE_SENT,
                    "This invoice can no longer take a payment.");
        }
        return invoiceById(id);
    }

    /**
     * A sent invoice is never edited: it gets a credit invoice with the same lines the other way
     * round, and the original is closed (§9.8).
     */
    @Transactional
    public InvoiceDetail creditInvoice(UUID publicId) {
        long id = publicIds.require("invoices", publicId);
        InvoiceDetail original = invoiceById(id);
        if ("CREDITED".equals(original.invoice().status())) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "This invoice was already credited.");
        }
        List<InvoiceLineForm> lines = new ArrayList<>();
        for (InvoiceLineRow line : original.lines()) {
            lines.add(new InvoiceLineForm(line.description(), line.quantity(),
                    line.unitPrice().negate(), line.vatRate()));
        }
        InvoiceForm credit = new InvoiceForm(
                "CREDIT",
                original.authorId(),
                original.orderId(),
                original.invoice().customerName(),
                original.customerAddress(),
                original.customerEmail(),
                LocalDate.now(),
                null,
                "Credit of " + original.invoice().number(),
                lines);
        long creditId = saveInvoice(credit, id);
        repository.markInvoiceCredited(id);
        record(AuditActions.INVOICE_CREDITED, id, Map.of("credit", creditId));
        return repository.invoice(creditId);
    }

    private void record(String action, Long entityId, Map<String, Object> detail) {
        audit.record(currentUser.idOrNull(), currentUser.emailOrNull(), action, "invoice", entityId,
                detail);
    }
}
