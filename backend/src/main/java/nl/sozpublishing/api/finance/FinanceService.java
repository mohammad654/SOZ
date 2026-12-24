package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.finance.FinanceDtos.AgreementRow;
import nl.sozpublishing.api.finance.FinanceDtos.AuthorOwed;
import nl.sozpublishing.api.finance.FinanceDtos.AuthorRoyaltyLine;
import nl.sozpublishing.api.finance.FinanceDtos.BookLine;
import nl.sozpublishing.api.finance.FinanceDtos.BookResult;
import nl.sozpublishing.api.finance.FinanceDtos.CostRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceDetail;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceLineRow;
import nl.sozpublishing.api.finance.FinanceDtos.InvoiceRow;
import nl.sozpublishing.api.finance.FinanceDtos.MonthRow;
import nl.sozpublishing.api.finance.FinanceDtos.Overview;
import nl.sozpublishing.api.finance.FinanceDtos.PayoutRow;
import nl.sozpublishing.api.finance.FinanceDtos.Point;
import nl.sozpublishing.api.finance.FinanceDtos.SaleRow;
import nl.sozpublishing.api.finance.FinanceDtos.YearReport;
import nl.sozpublishing.api.finance.FinanceRequests.AgreementEndForm;
import nl.sozpublishing.api.finance.FinanceRequests.AgreementForm;
import nl.sozpublishing.api.finance.FinanceRequests.CostForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoiceLineForm;
import nl.sozpublishing.api.finance.FinanceRequests.InvoicePaymentForm;
import nl.sozpublishing.api.finance.FinanceRequests.ManualSaleForm;
import nl.sozpublishing.api.finance.FinanceRequests.PayoutForm;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The finance use cases, for the owner only (R7.8). Every amount it answers with comes from
 * {@link RoyaltyCalculator} or from a sum in the database; this class decides nothing about money
 * on its own.
 */
@Service
public class FinanceService {

    private static final LocalDate LONG_AGO = LocalDate.of(1900, 1, 1);
    private static final Set<String> COST_CATEGORIES = Set.of(
            "EDITING", "DESIGN", "PRINTING", "ISBN", "PROMOTION", "TRANSLATION", "DISTRIBUTION",
            "OTHER");
    private static final Set<String> MANUAL_CHANNELS = Set.of("BOOKSHOP", "EVENT", "OTHER");
    private static final Set<String> INVOICE_TYPES = Set.of("SALE", "ROYALTY");

    private final FinanceRepository repository;
    private final RoyaltyRepository royalties;
    private final RoyaltyService royaltyService;
    private final RoyaltyCalculator calculator;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final Languages languages;

    public FinanceService(FinanceRepository repository, RoyaltyRepository royalties,
                          RoyaltyService royaltyService, RoyaltyCalculator calculator,
                          AuditService audit, CurrentUser currentUser, Languages languages) {
        this.repository = repository;
        this.royalties = royalties;
        this.royaltyService = royaltyService;
        this.calculator = calculator;
        this.audit = audit;
        this.currentUser = currentUser;
        this.languages = languages;
    }

    // ---------------------------------------------------------------- overview

    /** What a period looks like: sales, costs, royalties, result, open invoices and what is owed. */
    public Overview overview(LocalDate from, LocalDate to, String asked) {
        checkPeriod(from, to);
        String language = languages.resolve(asked);
        Map<Long, String> titles = repository.bookTitles(language);
        Map<Long, SalesTotals> salesPerBook = repository.salesPerBook(from, to);
        Map<Long, BigDecimal> costsPerBook = repository.costsPerBook(from, to);

        Set<Long> books = new LinkedHashSet<>(salesPerBook.keySet());
        books.addAll(costsPerBook.keySet());
        // One snapshot of the agreements and the ledger for every book on this screen: without it
        // the royalty of a book per month is one query per book per month.
        RoyaltyWindow window = royaltyService.windowFor(books, to);

        List<BookLine> lines = new ArrayList<>();
        BigDecimal royaltyTotal = Money.ZERO;
        for (Long bookId : books) {
            SalesTotals sales = salesPerBook.getOrDefault(bookId, SalesTotals.NOTHING);
            BigDecimal costs = costsPerBook.getOrDefault(bookId, Money.ZERO);
            BigDecimal royalty = window.earnedInPeriod(bookId, from, to);
            royaltyTotal = royaltyTotal.add(royalty);
            lines.add(new BookLine(
                    bookId,
                    titles.getOrDefault(bookId, ""),
                    sales.copies(),
                    sales.net(),
                    costs,
                    royalty,
                    calculator.resultForSoz(sales.net(), costs, royalty)));
        }
        lines.sort((left, right) -> right.netSales().compareTo(left.netSales()));

        SalesTotals totals = repository.salesTotals(from, to);
        BigDecimal costs = repository.costsTotal(from, to);
        BigDecimal royalty = Money.cents(royaltyTotal);

        return new Overview(
                from,
                to,
                totals.copies(),
                totals.gross(),
                totals.vat(),
                totals.net(),
                costs,
                royalty,
                calculator.resultForSoz(totals.net(), costs, royalty),
                repository.invoicesOpen(),
                owedToAuthors(to),
                monthPoints(from, to, books, false, window),
                monthPoints(from, to, books, true, window),
                lines);
    }

    /** Net sales, or the result, month by month, so the screen can draw a chart without summing. */
    private List<Point> monthPoints(LocalDate from, LocalDate to, Set<Long> books, boolean asResult,
                                    RoyaltyWindow window) {
        Map<YearMonth, SalesTotals> salesPerMonth = repository.salesPerMonth(from, to);
        Map<YearMonth, BigDecimal> costsPerMonth = repository.costsPerMonth(from, to);
        List<Point> points = new ArrayList<>();
        for (YearMonth month : monthsBetween(from, to)) {
            SalesTotals sales = salesPerMonth.getOrDefault(month, SalesTotals.NOTHING);
            if (!asResult) {
                points.add(new Point(month.toString(), sales.net()));
                continue;
            }
            BigDecimal costs = costsPerMonth.getOrDefault(month, Money.ZERO);
            BigDecimal royalty = Money.ZERO;
            LocalDate first = latest(month.atDay(1), from);
            LocalDate last = earliest(month.atEndOfMonth(), to);
            for (Long bookId : books) {
                royalty = royalty.add(window.earnedInPeriod(bookId, first, last));
            }
            points.add(new Point(month.toString(),
                    calculator.resultForSoz(sales.net(), costs, Money.cents(royalty))));
        }
        return points;
    }

    /** What every writer is still owed, counted up to a day. */
    public List<AuthorOwed> authorsOwed(LocalDate upTo) {
        // Every agreement, every ledger row and every payout in six queries: asking per writer and
        // per book is four queries a book, and this screen covers the whole list at once.
        List<Agreement> agreements = royalties.agreementsStartedBy(upTo);
        Map<Long, Set<Long>> booksPerAuthor = new LinkedHashMap<>();
        Set<Long> books = new LinkedHashSet<>();
        for (Agreement agreement : agreements) {
            booksPerAuthor.computeIfAbsent(agreement.authorId(), ignored -> new LinkedHashSet<>())
                    .add(agreement.bookId());
            books.add(agreement.bookId());
        }
        RoyaltyWindow window = royaltyService.windowFor(books, upTo);
        Map<Long, Map<Long, BigDecimal>> paidOutPerAuthorAndBook =
                royalties.paidOutPerAuthorAndBook(upTo);
        Map<Long, BigDecimal> paidOutPerAuthor = royalties.paidOutPerAuthor(upTo);

        List<AuthorOwed> owed = new ArrayList<>();
        repository.authorsWithAgreements().forEach((authorId, name) -> {
            BigDecimal earned = Money.ZERO;
            BigDecimal advances = Money.ZERO;
            BigDecimal owedNow = Money.ZERO;
            for (Long bookId : booksPerAuthor.getOrDefault(authorId, Set.of())) {
                BookRoyalty royalty = window.forBook(authorId, bookId, upTo, paidOutPerAuthorAndBook);
                earned = earned.add(royalty.earned());
                advances = advances.add(royalty.advance());
                owedNow = owedNow.add(royalty.owed());
            }
            owed.add(new AuthorOwed(authorId, name, Money.cents(earned), Money.cents(advances),
                    paidOutPerAuthor.getOrDefault(authorId, Money.ZERO), Money.cents(owedNow)));
        });
        return owed;
    }

    private BigDecimal owedToAuthors(LocalDate upTo) {
        BigDecimal total = Money.ZERO;
        for (AuthorOwed owed : authorsOwed(upTo)) {
            total = total.add(owed.owed());
        }
        return Money.cents(total);
    }

    // ---------------------------------------------------------------- one book (R7.7)

    /** For one book at any moment: cost, income, what the writers are owed, what Soz keeps. */
    public BookResult bookResult(long bookId, LocalDate upTo, String asked) {
        String language = languages.resolve(asked);
        Map<Long, String> titles = repository.bookTitles(language);
        if (!titles.containsKey(bookId)) {
            throw ApiException.notFound();
        }
        Integer stock = repository.bookStock(bookId);
        SalesTotals sales = royalties.sales(bookId, LONG_AGO, upTo);
        BigDecimal costs = royalties.costs(bookId, LONG_AGO, upTo);
        BigDecimal earned = royaltyService.earnedForBook(bookId, upTo);

        List<AuthorRoyaltyLine> authorLines = new ArrayList<>();
        BigDecimal advances = Money.ZERO;
        BigDecimal paidOut = Money.ZERO;
        BigDecimal owed = Money.ZERO;
        List<AgreementRow> agreements = repository.agreementRows(null, bookId, language);
        for (Long authorId : repository.authorsOfBookAgreements(bookId)) {
            BookRoyalty royalty = royaltyService.forBook(authorId, bookId, upTo);
            AgreementRow newest = agreements.stream()
                    .filter(row -> row.authorId() == authorId)
                    .findFirst()
                    .orElse(null);
            advances = advances.add(royalty.advance());
            paidOut = paidOut.add(royalty.paidOut());
            owed = owed.add(royalty.owed());
            authorLines.add(new AuthorRoyaltyLine(
                    authorId,
                    repository.authorName(authorId),
                    newest == null ? null : newest.model(),
                    newest == null ? null : newest.share(),
                    newest == null ? null : newest.amountPerCopy(),
                    royalty.advance(),
                    royalty.earned(),
                    royalty.paidOut(),
                    royalty.owed()));
        }

        List<Point> perMonth = new ArrayList<>();
        royalties.salesByMonth(bookId, LONG_AGO, upTo)
                .forEach((month, totals) -> perMonth.add(new Point(month.toString(), totals.net())));

        return new BookResult(
                bookId,
                titles.get(bookId),
                repository.bookSlug(bookId),
                stock == null ? 0 : stock,
                upTo,
                sales.copies(),
                sales.gross(),
                sales.vat(),
                sales.net(),
                costs,
                earned,
                Money.cents(advances),
                Money.cents(paidOut),
                Money.cents(owed),
                calculator.resultForSoz(sales.net(), costs, earned),
                agreements,
                authorLines,
                perMonth,
                repository.costRows(bookId, null, LONG_AGO, upTo, language));
    }

    // ---------------------------------------------------------------- agreements

    public List<AgreementRow> agreements(Long authorId, Long bookId, String asked) {
        return repository.agreementRows(authorId, bookId, languages.resolve(asked));
    }

    /** A new agreement. The terms of an agreement are never edited; a new one replaces it (§9.6). */
    public List<AgreementRow> saveAgreement(AgreementForm form, String asked) {
        if (!Set.of(Agreement.PERCENT_OF_SALES, Agreement.PERCENT_OF_PROFIT, Agreement.FIXED_PER_COPY)
                .contains(form.model())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "model", "unknown");
        }
        if (Agreement.FIXED_PER_COPY.equals(form.model())) {
            if (form.amountPerCopy() == null) {
                throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "amountPerCopy", "required");
            }
        } else if (form.share() == null) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "share", "required");
        }
        if (form.endsOn() != null && form.endsOn().isBefore(form.startsOn())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "endsOn", "before.start");
        }
        long id;
        try {
            id = repository.insertAgreement(form, currentUser.idOrNull());
        } catch (DuplicateKeyException alreadyOpen) {
            throw ApiException.conflict(ErrorCodes.AGREEMENT_OVERLAP,
                    "This writer already has an open agreement for this book.");
        }
        record(AuditActions.AGREEMENT_SAVED, "agreement", id,
                Map.of("author", form.authorId(), "book", form.bookId(), "model", form.model()));
        return repository.agreementRows(null, form.bookId(), languages.resolve(asked));
    }

    /** Closing an agreement, so a new one can take over from the next day. */
    public List<AgreementRow> endAgreement(long id, AgreementEndForm form, String asked) {
        if (repository.endAgreement(id, form.endsOn()) == 0) {
            throw ApiException.notFound();
        }
        record(AuditActions.AGREEMENT_SAVED, "agreement", id, Map.of("endsOn", form.endsOn().toString()));
        return repository.agreementRows(null, null, languages.resolve(asked));
    }

    // ---------------------------------------------------------------- costs

    public List<CostRow> costs(Long bookId, Long projectId, LocalDate from, LocalDate to,
                               String asked) {
        checkPeriod(from, to);
        return repository.costRows(bookId, projectId, from, to, languages.resolve(asked));
    }

    public List<CostRow> saveCost(Long id, CostForm form, LocalDate from, LocalDate to,
                                  String asked) {
        if (!COST_CATEGORIES.contains(form.category())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "category", "unknown");
        }
        if (form.bookId() == null && form.projectId() == null) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "bookId", "required");
        }
        if (id == null) {
            repository.insertCost(form, currentUser.idOrNull());
        } else if (repository.updateCost(id, form) == 0) {
            throw ApiException.notFound();
        }
        record(AuditActions.COST_SAVED, "cost", id,
                Map.of("amount", form.amount().toPlainString(), "category", form.category()));
        return repository.costRows(null, null, from, to, languages.resolve(asked));
    }

    // ---------------------------------------------------------------- sales

    public List<SaleRow> sales(Long bookId, LocalDate from, LocalDate to, String asked) {
        checkPeriod(from, to);
        return repository.saleRows(bookId, from, to, languages.resolve(asked));
    }

    /**
     * A sale entered by hand (§9.5). The browser sends the amount including VAT; the net amount and
     * the VAT are worked out here, once, half up, so the ledger never holds a rounding of a rounding.
     */
    public List<SaleRow> addManualSale(ManualSaleForm form, LocalDate from, LocalDate to,
                                       String asked) {
        if (!MANUAL_CHANNELS.contains(form.channel())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "channel", "unknown");
        }
        if (form.quantity() == 0) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "quantity", "zero");
        }
        boolean negative = form.correction();
        if (negative != form.quantity() < 0) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "quantity", "sign");
        }
        BigDecimal gross = Money.cents(form.grossAmount());
        BigDecimal vat = Money.vatInside(gross, form.vatRate());
        BigDecimal net = Money.cents(gross.subtract(vat));
        if (negative) {
            gross = gross.negate();
            vat = vat.negate();
            net = net.negate();
        }
        repository.insertSale(form, gross, vat, net, currentUser.idOrNull());
        record(AuditActions.SALE_ENTERED, "book", form.bookId(),
                Map.of("quantity", form.quantity(), "gross", gross.toPlainString(),
                        "channel", form.channel()));
        return repository.saleRows(null, from, to, languages.resolve(asked));
    }

    // ---------------------------------------------------------------- payouts

    public List<PayoutRow> payouts(Long authorId, LocalDate from, LocalDate to, String asked) {
        checkPeriod(from, to);
        return repository.payoutRows(authorId, from, to, languages.resolve(asked));
    }

    public List<PayoutRow> addPayout(PayoutForm form, LocalDate from, LocalDate to, String asked) {
        repository.insertPayout(form, currentUser.idOrNull());
        record(AuditActions.PAYOUT_SAVED, "author", form.authorId(),
                Map.of("amount", form.amount().toPlainString(), "paidOn", form.paidOn().toString()));
        return repository.payoutRows(null, from, to, languages.resolve(asked));
    }

    // ---------------------------------------------------------------- invoices

    public List<InvoiceRow> invoices(String status) {
        return repository.invoiceRows(status);
    }

    public InvoiceDetail invoice(long id) {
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
        InvoiceDetail detail = repository.invoice(id);
        record(AuditActions.INVOICE_ISSUED, "invoice", id,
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
                total, creditOfInvoiceId, currentUser.idOrNull());
    }

    public InvoiceDetail sendInvoice(long id) {
        requireInvoice(id);
        if (repository.markInvoiceSent(id) == 0) {
            throw ApiException.conflict(ErrorCodes.INVOICE_SENT, "This invoice was already sent.");
        }
        return invoice(id);
    }

    public InvoiceDetail payInvoice(long id, InvoicePaymentForm form) {
        requireInvoice(id);
        if (repository.addInvoicePayment(id, Money.cents(form.amount())) == 0) {
            throw ApiException.conflict(ErrorCodes.INVOICE_SENT,
                    "This invoice can no longer take a payment.");
        }
        return invoice(id);
    }

    private void requireInvoice(long id) {
        if (!repository.invoiceExists(id)) {
            throw ApiException.notFound();
        }
    }

    /**
     * A sent invoice is never edited: it gets a credit invoice with the same lines the other way
     * round, and the original is closed (§9.8).
     */
    @Transactional
    public InvoiceDetail creditInvoice(long id) {
        InvoiceDetail original = invoice(id);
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
        record(AuditActions.INVOICE_CREDITED, "invoice", id, Map.of("credit", creditId));
        return repository.invoice(creditId);
    }

    // ---------------------------------------------------------------- reports

    /** A year month by month, with the year total under it (R7.5). */
    public YearReport year(int year) {
        LocalDate from = LocalDate.of(year, 1, 1);
        LocalDate to = LocalDate.of(year, 12, 31);
        Map<YearMonth, SalesTotals> salesPerMonth = repository.salesPerMonth(from, to);
        Map<YearMonth, BigDecimal> costsPerMonth = repository.costsPerMonth(from, to);
        Set<Long> books = new LinkedHashSet<>(repository.salesPerBook(from, to).keySet());
        books.addAll(repository.costsPerBook(from, to).keySet());
        RoyaltyWindow window = royaltyService.windowFor(books, to);

        List<MonthRow> rows = new ArrayList<>();
        int copies = 0;
        BigDecimal netSales = Money.ZERO;
        BigDecimal costs = Money.ZERO;
        BigDecimal royalty = Money.ZERO;
        for (YearMonth month : monthsBetween(from, to)) {
            SalesTotals sales = salesPerMonth.getOrDefault(month, SalesTotals.NOTHING);
            BigDecimal monthCosts = costsPerMonth.getOrDefault(month, Money.ZERO);
            BigDecimal monthRoyalty = Money.ZERO;
            for (Long bookId : books) {
                monthRoyalty = monthRoyalty.add(window.earnedInPeriod(
                        bookId, month.atDay(1), month.atEndOfMonth()));
            }
            monthRoyalty = Money.cents(monthRoyalty);
            rows.add(new MonthRow(year, month.getMonthValue(), sales.copies(), sales.net(),
                    monthCosts, monthRoyalty,
                    calculator.resultForSoz(sales.net(), monthCosts, monthRoyalty)));
            copies += sales.copies();
            netSales = netSales.add(sales.net());
            costs = costs.add(monthCosts);
            royalty = royalty.add(monthRoyalty);
        }
        MonthRow total = new MonthRow(year, 0, copies, Money.cents(netSales), Money.cents(costs),
                Money.cents(royalty),
                calculator.resultForSoz(Money.cents(netSales), Money.cents(costs), Money.cents(royalty)));
        return new YearReport(year, rows, total);
    }

    // ---------------------------------------------------------------- shared

    private void checkPeriod(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "to", "before.from");
        }
    }

    private List<YearMonth> monthsBetween(LocalDate from, LocalDate to) {
        List<YearMonth> months = new ArrayList<>();
        YearMonth last = YearMonth.from(to);
        for (YearMonth month = YearMonth.from(from); !month.isAfter(last); month = month.plusMonths(1)) {
            months.add(month);
        }
        return months;
    }

    private LocalDate latest(LocalDate left, LocalDate right) {
        return left.isAfter(right) ? left : right;
    }

    private LocalDate earliest(LocalDate left, LocalDate right) {
        return left.isBefore(right) ? left : right;
    }

    private void record(String action, String entityType, Long entityId, Map<String, Object> detail) {
        audit.record(currentUser.idOrNull(), currentUser.emailOrNull(), action, entityType, entityId,
                detail);
    }
}
