package nl.sozpublishing.api.common.db;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

/**
 * The calendar months a period touches, first to last, both ends included. Every screen that shows
 * a month row or a month point counts them the same way, so they count them here.
 */
public final class Months {

    private Months() {
    }

    public static List<YearMonth> between(LocalDate from, LocalDate to) {
        List<YearMonth> months = new ArrayList<>();
        YearMonth last = YearMonth.from(to);
        for (YearMonth month = YearMonth.from(from); !month.isAfter(last); month = month.plusMonths(1)) {
            months.add(month);
        }
        return months;
    }
}
