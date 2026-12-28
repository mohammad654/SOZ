package nl.sozpublishing.api.database;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code database} (§5.6): the sums worked out by hand and held against the API. The example
 * is the one in the instructions (§9.6): a hundred copies at €21.80 including 9% VAT are €2,000.00
 * of net sales; with €1,200.00 of costs, half of the profit and a €100.00 advance, the writer earns
 * €400.00 and is owed €300.00, and €400.00 is left for Soz.
 *
 * <p>By hand: 100 × 21.80 = 2,180.00 including VAT. The VAT in it is 2,180.00 − 2,180.00 ÷ 1.09 =
 * 180.00, so the net sales are 2,000.00. Profit is 2,000.00 − 1,200.00 = 800.00; half of that is
 * 400.00 earned; minus the 100.00 advance leaves 300.00 to pay. Soz keeps 2,000.00 − 1,200.00 −
 * 400.00 = 400.00.
 */
@ItTest
@DisplayName("The sums of one book, worked out by hand")
class FinanceByHandIT {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    @Test
    @DisplayName("match what the API answers to the cent")
    void theApiAgreesWithPenAndPaper() {
        ApiClient owner = new ApiClient(port).from("10.88.0.1").primeCsrf();
        assertThat(owner.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"))
                .status()).isEqualTo(200);

        // A book nothing has happened to yet, and an author who has no agreement on it.
        Map<String, Object> book = db.sql("""
                        SELECT b.public_id AS book, (SELECT a.public_id FROM book_authors ba
                                JOIN authors a ON a.id = ba.author_id
                                WHERE ba.book_id = b.id ORDER BY a.id LIMIT 1) AS author
                        FROM books b
                        WHERE NOT EXISTS (SELECT 1 FROM sales s WHERE s.book_id = b.id)
                          AND NOT EXISTS (SELECT 1 FROM agreements g WHERE g.book_id = b.id)
                          AND NOT EXISTS (SELECT 1 FROM costs c WHERE c.book_id = b.id)
                          AND EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = b.id)
                        ORDER BY b.id LIMIT 1
                        """)
                .query()
                .singleRow();
        String bookId = String.valueOf(book.get("book"));
        String authorId = String.valueOf(book.get("author"));
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Europe/Amsterdam"));

        Map<String, Object> agreement = new LinkedHashMap<>();
        agreement.put("authorId", authorId);
        agreement.put("bookId", bookId);
        agreement.put("model", "PERCENT_OF_PROFIT");
        agreement.put("share", "50.00");
        agreement.put("advance", "100.00");
        agreement.put("startsOn", today.minusMonths(1).toString());
        agreement.put("note", "The worked example of §9.6");
        ApiClient.Response saved = owner.post("/api/v1/owner/finance/agreements", agreement);
        assertThat(saved.status()).as("the agreement: %s", saved.body()).isIn(200, 201, 202);

        // The screen that adds a sale shows the list again afterwards, so it sends the period too.
        String period = "?from=" + today.minusMonths(1) + "&to=" + today.plusDays(1);
        ApiClient.Response sale = owner.post("/api/v1/owner/finance/sales" + period, Map.of(
                "bookId", bookId, "channel", "EVENT", "soldOn", today.toString(),
                "quantity", 100, "grossAmount", "2180.00", "vatRate", "9.00",
                "correction", false, "note", "A hundred copies at 21.80"));
        assertThat(sale.status()).as("the sale: %s", sale.body()).isIn(200, 201, 202);

        ApiClient.Response cost = owner.post("/api/v1/owner/finance/costs" + period, Map.of(
                "bookId", bookId, "description", "Printing", "category", "PRINTING",
                "amount", "1200.00", "vatAmount", "0.00", "incurredOn", today.toString()));
        assertThat(cost.status()).as("the costs: %s", cost.body()).isIn(200, 201, 202);

        ApiClient.Response result = owner.get("/api/v1/owner/finance/books/" + bookId);
        assertThat(result.status()).as("the result of the book: %s", result.body()).isEqualTo(200);
        String body = result.body();

        assertThat(body).as("a hundred copies").contains("\"copiesSold\":100");
        assertThat(body).as("2,180.00 including VAT").contains("\"grossSales\":2180.00");
        assertThat(body).as("180.00 of VAT").contains("\"vat\":180.00");
        assertThat(body).as("2,000.00 net").contains("\"netSales\":2000.00");
        assertThat(body).as("1,200.00 of costs").contains("\"costs\":1200.00");
        assertThat(body).as("400.00 earned").contains("\"royaltyEarned\":400.00");
        assertThat(body).as("the 100.00 advance").contains("\"advances\":100.00");
        assertThat(body).as("300.00 still to pay").contains("\"owedToAuthors\":300.00");
        assertThat(body).as("400.00 left for Soz").contains("\"result\":400.00");

        // The same numbers in the database, so the screen and the books of account agree.
        Map<String, Object> rows = db.sql("""
                        SELECT (SELECT sum(gross_amount) FROM sales s JOIN books b ON b.id = s.book_id
                                WHERE b.public_id = CAST(:book AS uuid)) AS gross,
                               (SELECT sum(vat_amount) FROM sales s JOIN books b ON b.id = s.book_id
                                WHERE b.public_id = CAST(:book AS uuid)) AS vat,
                               (SELECT sum(net_amount) FROM sales s JOIN books b ON b.id = s.book_id
                                WHERE b.public_id = CAST(:book AS uuid)) AS net
                        """)
                .param("book", bookId)
                .query()
                .singleRow();
        assertThat((java.math.BigDecimal) rows.get("gross")).isEqualByComparingTo("2180.00");
        assertThat((java.math.BigDecimal) rows.get("vat")).isEqualByComparingTo("180.00");
        assertThat((java.math.BigDecimal) rows.get("net")).isEqualByComparingTo("2000.00");
    }
}
