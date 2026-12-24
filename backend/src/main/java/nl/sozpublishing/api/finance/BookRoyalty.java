package nl.sozpublishing.api.finance;

import java.math.BigDecimal;

/**
 * What one writer earned on one book up to a day. Costs, profit and shares are deliberately not
 * part of this record: the writer portal shows it as it is, and D-07 allows no percentages there.
 */
public record BookRoyalty(
        long bookId,
        int copies,
        BigDecimal netSales,
        BigDecimal earned,
        BigDecimal advance,
        BigDecimal paidOut,
        BigDecimal owed,
        boolean hasAgreement) {
}
