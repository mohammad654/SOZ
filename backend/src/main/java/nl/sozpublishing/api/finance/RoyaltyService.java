package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Turns agreements and the sales ledger into amounts. One writer and one book can have several
 * agreements over time; each one counts only the days it covers (§9.6), and the amounts are added.
 */
@Service
public class RoyaltyService {

    private static final LocalDate LONG_AGO = LocalDate.of(1900, 1, 1);

    private final RoyaltyRepository repository;
    private final RoyaltyCalculator calculator;

    public RoyaltyService(RoyaltyRepository repository, RoyaltyCalculator calculator) {
        this.repository = repository;
        this.calculator = calculator;
    }

    /** Everything that is owed to one writer for one book, counted up to and including a day. */
    public BookRoyalty forBook(long authorId, long bookId, LocalDate upTo) {
        List<Agreement> agreements = repository.agreementsForBook(bookId).stream()
                .filter(agreement -> agreement.authorId() == authorId)
                .filter(agreement -> agreement.coversAnythingUpTo(upTo))
                .toList();

        SalesTotals allSales = repository.sales(bookId, LONG_AGO, upTo);
        if (agreements.isEmpty()) {
            return new BookRoyalty(bookId, allSales.copies(), allSales.net(),
                    Money.ZERO, Money.ZERO, Money.ZERO, Money.ZERO, false);
        }

        BigDecimal earned = Money.ZERO;
        BigDecimal advance = Money.ZERO;
        for (Agreement agreement : agreements) {
            LocalDate last = agreement.lastDayUpTo(upTo);
            SalesTotals sales = repository.sales(bookId, agreement.startsOn(), last);
            BigDecimal costs = repository.costs(bookId, agreement.startsOn(), last);
            earned = earned.add(calculator.earned(agreement, sales, costs));
            advance = advance.add(agreement.advance() == null ? Money.ZERO : agreement.advance());
        }
        BigDecimal paidOut = repository.paidOut(authorId, bookId, upTo);
        return new BookRoyalty(bookId, allSales.copies(), allSales.net(),
                Money.cents(earned), Money.cents(advance), paidOut,
                calculator.owed(earned, advance, paidOut), true);
    }

    /**
     * Royalty earned on one book by every agreement on it, counted up to and including a day. The
     * finance screens need the book as a whole; the writer portal asks per writer.
     */
    public BigDecimal earnedForBook(long bookId, LocalDate upTo) {
        BigDecimal earned = Money.ZERO;
        for (Agreement agreement : repository.agreementsForBook(bookId)) {
            if (!agreement.coversAnythingUpTo(upTo)) {
                continue;
            }
            LocalDate last = agreement.lastDayUpTo(upTo);
            earned = earned.add(calculator.earned(
                    agreement,
                    repository.sales(bookId, agreement.startsOn(), last),
                    repository.costs(bookId, agreement.startsOn(), last)));
        }
        return Money.cents(earned);
    }

    /**
     * The same arithmetic as {@link #earnedForBook} and {@link #earnedForBookInPeriod}, for many
     * books at once and in three queries. A screen that shows a row per book and a point per month
     * asks for a window instead of asking per book, which is one query per book per month.
     */
    public RoyaltyWindow windowFor(java.util.Collection<Long> bookIds, LocalDate upTo) {
        return new RoyaltyWindow(
                repository.agreementsForBooks(bookIds),
                repository.salesByBookAndDay(bookIds, upTo),
                repository.costsByBookAndDay(bookIds, upTo),
                calculator);
    }

    /**
     * The royalty that falls inside a period: earned up to the last day minus earned up to the day
     * before the first, the same way a month is counted in §9.6.
     */
    public BigDecimal earnedForBookInPeriod(long bookId, LocalDate from, LocalDate to) {
        return Money.cents(earnedForBook(bookId, to).subtract(earnedForBook(bookId, from.minusDays(1))));
    }

    /** Everything already paid out to a writer, over all their books. */
    public BigDecimal paidOutToAuthor(long authorId, LocalDate upTo) {
        return repository.paidOutToAuthor(authorId, upTo);
    }

    /**
     * The royalty of one book month by month. Every month in the range is answered, also a month
     * without a sale, so the table reads as a calendar.
     */
    public List<RoyaltyCalculator.MonthlyRoyalty> months(long authorId, long bookId,
                                                         LocalDate from, LocalDate to) {
        List<Agreement> agreements = repository.agreementsForBook(bookId).stream()
                .filter(agreement -> agreement.authorId() == authorId)
                .filter(agreement -> agreement.coversAnythingUpTo(to))
                .toList();
        Map<YearMonth, SalesTotals> salesPerMonth = repository.salesByMonth(bookId, LONG_AGO, to);
        Map<String, BigDecimal> earnedByDay = new HashMap<>();

        List<RoyaltyCalculator.MonthlyRoyalty> result = new ArrayList<>();
        for (YearMonth month : monthsBetween(from, to)) {
            SalesTotals inMonth = salesPerMonth.getOrDefault(month, SalesTotals.NOTHING);
            BigDecimal royalty = Money.ZERO;
            for (Agreement agreement : agreements) {
                BigDecimal toEnd = earnedUpTo(agreement, bookId, month.atEndOfMonth(), to, earnedByDay);
                BigDecimal before = earnedUpTo(agreement, bookId, month.atDay(1).minusDays(1), to, earnedByDay);
                royalty = royalty.add(toEnd.subtract(before));
            }
            result.add(new RoyaltyCalculator.MonthlyRoyalty(
                    month, inMonth.copies(), inMonth.net(), Money.cents(royalty)));
        }
        return result;
    }

    /**
     * Royalty earned from the start of the agreement up to and including a day. The answer is kept,
     * because the end of one month and the day before the next are the same boundary.
     */
    private BigDecimal earnedUpTo(Agreement agreement, long bookId, LocalDate day, LocalDate to,
                                  Map<String, BigDecimal> cache) {
        LocalDate last = agreement.lastDayUpTo(day.isAfter(to) ? to : day);
        if (last.isBefore(agreement.startsOn())) {
            return Money.ZERO;
        }
        return cache.computeIfAbsent(agreement.id() + "@" + last, key -> calculator.earned(
                agreement,
                repository.sales(bookId, agreement.startsOn(), last),
                repository.costs(bookId, agreement.startsOn(), last)));
    }

    private List<YearMonth> monthsBetween(LocalDate from, LocalDate to) {
        List<YearMonth> months = new ArrayList<>();
        YearMonth last = YearMonth.from(to);
        for (YearMonth month = YearMonth.from(from); !month.isAfter(last); month = month.plusMonths(1)) {
            months.add(month);
        }
        return months;
    }
}
