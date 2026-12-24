package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.YearMonth;

/**
 * The royalty rules of §9.6, in one place, so the writer portal and the finance screens can never
 * answer differently. Nothing here reads the database: it is given the numbers and returns amounts.
 *
 * <p>Worked example from the instructions: 100 copies at €21.80 including 9% VAT give €2,000.00 net
 * sales. With €1,200.00 of costs, 50% of profit and a €100.00 advance, earned is €400.00 and owed
 * is €300.00.
 */
@Component
public class RoyaltyCalculator {

    /** Royalty earned over the sales and costs given, for one agreement. */
    public BigDecimal earned(Agreement agreement, SalesTotals sales, BigDecimal costs) {
        return switch (agreement.model()) {
            case Agreement.PERCENT_OF_SALES -> Money.percentageOf(sales.net(), agreement.share());
            case Agreement.PERCENT_OF_PROFIT -> Money.percentageOf(profit(sales.net(), costs), agreement.share());
            case Agreement.FIXED_PER_COPY -> Money.times(agreement.amountPerCopy(), sales.copies());
            default -> Money.ZERO;
        };
    }

    /** What is still to be paid: the advance is settled first, then what was already paid out. */
    public BigDecimal owed(BigDecimal earned, BigDecimal advance, BigDecimal paidOut) {
        BigDecimal afterAdvance = earned.subtract(advance == null ? Money.ZERO : advance);
        return Money.cents(notBelowZero(afterAdvance).subtract(paidOut == null ? Money.ZERO : paidOut));
    }

    /** What Soz keeps on a book: net sales minus costs minus the royalty earned (§9.7). */
    public BigDecimal resultForSoz(BigDecimal netSales, BigDecimal costs, BigDecimal royaltyEarned) {
        return Money.cents(netSales
                .subtract(costs == null ? Money.ZERO : costs)
                .subtract(royaltyEarned == null ? Money.ZERO : royaltyEarned));
    }

    private BigDecimal profit(BigDecimal netSales, BigDecimal costs) {
        return notBelowZero(netSales.subtract(costs == null ? Money.ZERO : costs));
    }

    private BigDecimal notBelowZero(BigDecimal amount) {
        return amount.compareTo(BigDecimal.ZERO) < 0 ? Money.ZERO : Money.cents(amount);
    }

    public record MonthlyRoyalty(YearMonth month, int copies, BigDecimal netSales, BigDecimal royalty) {
    }
}
