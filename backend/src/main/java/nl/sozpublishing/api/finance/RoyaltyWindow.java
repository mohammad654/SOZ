package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;

/**
 * The royalty of many books over many periods, worked out from three queries instead of one query
 * per book per month. The arithmetic is the same as {@link RoyaltyService#earnedForBook}: every
 * agreement counts from its own first day up to the day asked about, and a period is the difference
 * between the day it ends and the day before it starts (§9.6).
 *
 * <p>It is a snapshot, made for one screen and thrown away with it, never a cache that lives on.
 */
public final class RoyaltyWindow {

    /** Earlier than any sale Soz will ever book, so "everything up to a day" needs no special case. */
    private static final LocalDate FIRST_DAY = LocalDate.of(1900, 1, 1);

    private final Map<Long, List<Agreement>> agreements;
    private final Map<Long, NavigableMap<LocalDate, SalesTotals>> salesByDay;
    private final Map<Long, NavigableMap<LocalDate, BigDecimal>> costsByDay;
    private final RoyaltyCalculator calculator;

    RoyaltyWindow(Map<Long, List<Agreement>> agreements,
                  Map<Long, NavigableMap<LocalDate, SalesTotals>> salesByDay,
                  Map<Long, NavigableMap<LocalDate, BigDecimal>> costsByDay,
                  RoyaltyCalculator calculator) {
        this.agreements = agreements;
        this.salesByDay = salesByDay;
        this.costsByDay = costsByDay;
        this.calculator = calculator;
    }

    /** Royalty earned on one book by every agreement on it, counted up to and including a day. */
    public BigDecimal earnedUpTo(long bookId, LocalDate day) {
        BigDecimal earned = Money.ZERO;
        for (Agreement agreement : agreements.getOrDefault(bookId, List.of())) {
            if (!agreement.coversAnythingUpTo(day)) {
                continue;
            }
            LocalDate last = agreement.lastDayUpTo(day);
            earned = earned.add(calculator.earned(
                    agreement,
                    sales(bookId, agreement.startsOn(), last),
                    costs(bookId, agreement.startsOn(), last)));
        }
        return Money.cents(earned);
    }

    /**
     * Everything owed to one writer for one book, counted up to a day: the same answer as
     * {@link RoyaltyService#forBook}, taken from this snapshot instead of from four queries.
     */
    public BookRoyalty forBook(long authorId, long bookId, LocalDate upTo,
                               Map<Long, Map<Long, BigDecimal>> paidOutPerAuthorAndBook) {
        List<Agreement> mine = agreements.getOrDefault(bookId, List.of()).stream()
                .filter(agreement -> agreement.authorId() == authorId)
                .filter(agreement -> agreement.coversAnythingUpTo(upTo))
                .toList();
        SalesTotals allSales = sales(bookId, FIRST_DAY, upTo);
        if (mine.isEmpty()) {
            return new BookRoyalty(bookId, allSales.copies(), allSales.net(),
                    Money.ZERO, Money.ZERO, Money.ZERO, Money.ZERO, false);
        }
        BigDecimal earned = Money.ZERO;
        BigDecimal advance = Money.ZERO;
        for (Agreement agreement : mine) {
            LocalDate last = agreement.lastDayUpTo(upTo);
            earned = earned.add(calculator.earned(agreement,
                    sales(bookId, agreement.startsOn(), last),
                    costs(bookId, agreement.startsOn(), last)));
            advance = advance.add(agreement.advance() == null ? Money.ZERO : agreement.advance());
        }
        BigDecimal paidOut = paidOutPerAuthorAndBook
                .getOrDefault(authorId, Map.of())
                .getOrDefault(bookId, Money.ZERO);
        return new BookRoyalty(bookId, allSales.copies(), allSales.net(),
                Money.cents(earned), Money.cents(advance), paidOut,
                calculator.owed(earned, advance, paidOut), true);
    }

    /** The royalty that falls inside a period, the way a month is counted in §9.6. */
    public BigDecimal earnedInPeriod(long bookId, LocalDate from, LocalDate to) {
        return Money.cents(earnedUpTo(bookId, to).subtract(earnedUpTo(bookId, from.minusDays(1))));
    }

    private SalesTotals sales(long bookId, LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            return SalesTotals.NOTHING;
        }
        SalesTotals total = SalesTotals.NOTHING;
        for (SalesTotals day : between(salesByDay.get(bookId), from, to)) {
            total = total.plus(day);
        }
        return total;
    }

    private BigDecimal costs(long bookId, LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            return Money.ZERO;
        }
        BigDecimal total = Money.ZERO;
        for (BigDecimal day : between(costsByDay.get(bookId), from, to)) {
            total = total.add(day);
        }
        return Money.cents(total);
    }

    private static <T> Iterable<T> between(NavigableMap<LocalDate, T> byDay, LocalDate from, LocalDate to) {
        if (byDay == null || byDay.isEmpty()) {
            return new TreeMap<LocalDate, T>().values();
        }
        return byDay.subMap(from, true, to, true).values();
    }
}
