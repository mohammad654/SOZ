package nl.sozpublishing.api.finance;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * What was agreed with one writer for one book (§9.6). Terms never change in place: when they do
 * change, the old agreement gets an end date and the new one counts only from its own start date.
 */
public record Agreement(
        long id,
        long authorId,
        long bookId,
        String model,
        BigDecimal share,
        BigDecimal amountPerCopy,
        BigDecimal advance,
        LocalDate startsOn,
        LocalDate endsOn,
        String note) {

    public static final String PERCENT_OF_SALES = "PERCENT_OF_SALES";
    public static final String PERCENT_OF_PROFIT = "PERCENT_OF_PROFIT";
    public static final String FIXED_PER_COPY = "FIXED_PER_COPY";

    public boolean isOpen() {
        return endsOn == null;
    }

    /** The last day this agreement counts, bounded by the day asked about. */
    public LocalDate lastDayUpTo(LocalDate day) {
        return endsOn != null && endsOn.isBefore(day) ? endsOn : day;
    }

    public boolean coversAnythingUpTo(LocalDate day) {
        return !startsOn.isAfter(day);
    }
}
