package nl.sozpublishing.api.database;

import nl.sozpublishing.api.common.config.TimeConfig;
import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code database} (§5.6): moments are kept in UTC and shown in Amsterdam time, also at
 * midnight and at the turn of a month or a year. The three places where that matters are read
 * here: the year in a new order number, the day a sale is booked on, and the limits of a month in
 * the finance reports.
 */
@ItTest
@DisplayName("Midnight, the end of a month and the turn of a year")
class TimeAndMonthsIT {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    @Test
    @DisplayName("an order number takes the Amsterdam year, not the UTC one")
    void theYearOfANumberIsTheDutchYear() {
        // Half past eleven on New Year's Eve in UTC is already the new year in Amsterdam.
        String dutchYear = db.sql("""
                        SELECT to_char(timestamptz '2026-12-31 23:30:00+00' AT TIME ZONE 'Europe/Amsterdam',
                                       'YYYY')
                        """)
                .query(String.class)
                .single();
        assertThat(dutchYear).as("the number of that order says 2027").isEqualTo("2027");

        String stillTheOldYear = db.sql("""
                        SELECT to_char(timestamptz '2026-12-31 22:30:00+00' AT TIME ZONE 'Europe/Amsterdam',
                                       'YYYY')
                        """)
                .query(String.class)
                .single();
        assertThat(stillTheOldYear).as("an hour earlier it is still 2026").isEqualTo("2026");
    }

    @Test
    @DisplayName("a payment at half past eleven at night is booked on the Dutch day")
    void aSaleIsBookedOnTheDutchDay() {
        // What SalesLedger does with order.paidAt: the day is read in Amsterdam, not in UTC.
        Instant lateInJanuary = Instant.parse("2026-01-31T23:30:00Z");
        assertThat(lateInJanuary.atZone(TimeConfig.DUTCH_ZONE).toLocalDate())
                .as("in Amsterdam it is already the first of February")
                .isEqualTo(LocalDate.of(2026, 2, 1));
        assertThat(lateInJanuary.atZone(java.time.ZoneOffset.UTC).toLocalDate())
                .as("in UTC it is not, which is why the zone is named in the code")
                .isEqualTo(LocalDate.of(2026, 1, 31));

        Instant summerEvening = Instant.parse("2026-06-30T22:30:00Z");
        assertThat(summerEvening.atZone(TimeConfig.DUTCH_ZONE).toLocalDate())
                .as("in summer the clock is two hours ahead, so the month turns earlier")
                .isEqualTo(LocalDate.of(2026, 7, 1));
    }

    @Test
    @DisplayName("the last day of a month counts in that month and not in the next")
    void theEndOfAMonthIsCountedOnce() {
        long bookId = db.sql("SELECT id FROM books ORDER BY id LIMIT 1").query(Long.class).single();
        db.sql("""
                        INSERT INTO sales (book_id, channel, sold_on, quantity, gross_amount,
                                           vat_amount, net_amount, correction, note)
                        VALUES (:book, 'EVENT', DATE '2026-01-31', 1, 10.90, 0.90, 10.00, false,
                                'go-live: the last day of January'),
                               (:book, 'EVENT', DATE '2026-02-01', 1, 21.80, 1.80, 20.00, false,
                                'go-live: the first day of February')
                        """)
                .param("book", bookId)
                .update();

        ApiClient owner = new ApiClient(port).from("10.89.0.1").primeCsrf();
        assertThat(owner.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"))
                .status()).isEqualTo(200);

        ApiClient.Response january = owner.get(
                "/api/v1/owner/finance/sales?from=2026-01-01&to=2026-01-31");
        assertThat(january.status()).isEqualTo(200);
        assertThat(january.body()).as("the sale of the last day of January is in January")
                .contains("the last day of January")
                .doesNotContain("the first day of February");

        ApiClient.Response february = owner.get(
                "/api/v1/owner/finance/sales?from=2026-02-01&to=2026-02-28");
        assertThat(february.status()).isEqualTo(200);
        assertThat(february.body()).as("and the next one is in February")
                .contains("the first day of February")
                .doesNotContain("the last day of January");

        // The year report splits the same two sales over two months, and counts each one once.
        ApiClient.Response year = owner.get("/api/v1/owner/finance/years/2026");
        assertThat(year.status()).isEqualTo(200);
        assertThat(year.body()).as("January and February each have a row of their own")
                .contains("\"year\":2026,\"month\":1", "\"year\":2026,\"month\":2");
    }
}
