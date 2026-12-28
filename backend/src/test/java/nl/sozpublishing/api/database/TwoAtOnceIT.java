package nl.sozpublishing.api.database;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code database} (§5.6): two people at the same moment. The last copy, one discount code
 * and two invoices in the same second. Both callers start together behind a barrier, so the two
 * requests really overlap instead of following each other.
 */
@ItTest
@DisplayName("Two people at the same moment")
class TwoAtOnceIT {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    /** Runs both pieces of work at the same moment and gives back what each one answered. */
    private <T> List<T> together(Callable<T> first, Callable<T> second) {
        CyclicBarrier start = new CyclicBarrier(2);
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            List<Future<T>> answers = List.of(
                    pool.submit(waitingFor(start, first)),
                    pool.submit(waitingFor(start, second)));
            List<T> results = new ArrayList<>();
            for (Future<T> answer : answers) {
                try {
                    results.add(answer.get());
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException("interrupted", e);
                } catch (ExecutionException e) {
                    throw new IllegalStateException(e.getCause());
                }
            }
            return results;
        }
    }

    private <T> Callable<T> waitingFor(CyclicBarrier start, Callable<T> work) {
        return () -> {
            start.await();
            return work.call();
        };
    }

    private ApiClient visitor(String ip) {
        return new ApiClient(port).from(ip).primeCsrf();
    }

    private String quoteFor(ApiClient client, String book, int quantity, String discountCode) {
        Map<String, Object> form = new LinkedHashMap<>();
        form.put("items", List.of(Map.of("bookId", book, "quantity", quantity)));
        form.put("email", "two-at-once@demo.sozpublishing.nl");
        form.put("firstName", "Two");
        form.put("lastName", "Atonce");
        form.put("addressLine1", "Teststraat 1");
        form.put("postalCode", "1011AA");
        form.put("city", "Amsterdam");
        form.put("country", "NL");
        form.put("language", "en");
        form.put("website", "");
        if (discountCode != null) {
            form.put("discountCode", discountCode);
        }
        ApiClient.Response quote = client.post("/api/v1/public/quotes", form);
        assertThat(quote.status()).as("a quotation: %s", quote.body()).isIn(200, 201, 202);
        return token(quote.body());
    }

    private String token(String json) {
        int at = json.indexOf("\"token\":\"");
        assertThat(at).as("the quotation holds a token: %s", json).isNotNegative();
        return json.substring(at + 9, json.indexOf('"', at + 9));
    }

    @Test
    @DisplayName("the last copy goes to one of them, and the stock never goes below nothing")
    void theLastCopyIsSoldOnlyOnce() {
        // The last published book with copies left, so the tests that want a book in stock keep
        // theirs. Its stock is set to one copy: the case this test is about.
        Map<String, Object> book = db.sql("""
                        SELECT id, public_id FROM books WHERE status = 'PUBLISHED' AND stock > 0
                        ORDER BY id DESC LIMIT 1
                        """)
                .query()
                .singleRow();
        long bookId = (long) book.get("id");
        String publicId = book.get("public_id").toString();
        db.sql("UPDATE books SET stock = 1 WHERE id = :id").param("id", bookId).update();

        ApiClient first = visitor("10.86.0.1");
        ApiClient second = visitor("10.86.0.2");
        String firstToken = quoteFor(first, publicId, 1, null);
        String secondToken = quoteFor(second, publicId, 1, null);

        Map<String, Object> order = Map.of("method", "TEST", "agreed", true);
        List<ApiClient.Response> answers = together(
                () -> first.post("/api/v1/public/quotes/" + firstToken + "/order", order),
                () -> second.post("/api/v1/public/quotes/" + secondToken + "/order", order));

        List<Integer> statuses = answers.stream().map(ApiClient.Response::status).toList();
        assertThat(statuses).as("one is served, the other is told the truth: %s",
                        answers.stream().map(ApiClient.Response::body).toList())
                .containsAnyOf(200, 201, 202);
        assertThat(statuses.stream().filter(status -> status < 300).count())
                .as("only one of the two gets the last copy").isEqualTo(1);
        assertThat(statuses).as("and nothing failed with a fault")
                .allSatisfy(status -> assertThat(status).isLessThan(500));

        int stock = db.sql("SELECT stock FROM books WHERE id = :id").param("id", bookId)
                .query(Integer.class).single();
        assertThat(stock).as("the stock is never below nothing").isZero();
    }

    @Test
    @DisplayName("a code for one use is used once, whoever is first")
    void aDiscountCodeForOneUseIsCountedOnce() {
        db.sql("""
                        INSERT INTO discount_codes (code, percentage, max_uses, used_count, active)
                        VALUES ('GOLIVE-ONCE', 10.00, 1, 0, true)
                        ON CONFLICT DO NOTHING
                        """)
                .update();
        Map<String, Object> book = db.sql("""
                        SELECT id, public_id FROM books WHERE status = 'PUBLISHED' AND stock > 2
                        ORDER BY id LIMIT 1
                        """)
                .query()
                .singleRow();
        String publicId = book.get("public_id").toString();

        ApiClient first = visitor("10.86.1.1");
        ApiClient second = visitor("10.86.1.2");
        String firstToken = quoteFor(first, publicId, 1, "GOLIVE-ONCE");
        String secondToken = quoteFor(second, publicId, 1, "GOLIVE-ONCE");

        Map<String, Object> order = Map.of("method", "TEST", "agreed", true);
        List<ApiClient.Response> answers = together(
                () -> first.post("/api/v1/public/quotes/" + firstToken + "/order", order),
                () -> second.post("/api/v1/public/quotes/" + secondToken + "/order", order));
        assertThat(answers.stream().map(ApiClient.Response::status).toList())
                .allSatisfy(status -> assertThat(status).isLessThan(500));

        int used = db.sql("SELECT used_count FROM discount_codes WHERE code = 'GOLIVE-ONCE'")
                .query(Integer.class).single();
        assertThat(used).as("a code for one use is never used twice").isEqualTo(1);
    }

    @Test
    @DisplayName("two invoices in the same second get two numbers, with no gap")
    void twoInvoicesInTheSameSecondAreNumberedCleanly() {
        ApiClient owner = new ApiClient(port).from("10.86.2.1").primeCsrf();
        assertThat(owner.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"))
                .status()).isEqualTo(200);
        ApiClient alsoOwner = new ApiClient(port).from("10.86.2.2").primeCsrf();
        assertThat(alsoOwner.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"))
                .status()).isEqualTo(200);

        int year = LocalDate.now(java.time.ZoneId.of("Europe/Amsterdam")).getYear();
        int before = highestSequence(year);

        Map<String, Object> form = new LinkedHashMap<>();
        form.put("type", "SALE");
        form.put("customerName", "Two At Once");
        form.put("customerAddress", "Teststraat 1, Amsterdam");
        form.put("customerEmail", "two-at-once@demo.sozpublishing.nl");
        form.put("issuedOn", LocalDate.now(java.time.ZoneId.of("Europe/Amsterdam")).toString());
        form.put("lines", List.of(Map.of("description", "A book", "quantity", "1",
                "unitPrice", "20.00", "vatRate", "9.00")));

        List<ApiClient.Response> answers = together(
                () -> owner.post("/api/v1/owner/finance/invoices", form),
                () -> alsoOwner.post("/api/v1/owner/finance/invoices", form));
        List<Integer> statuses = answers.stream().map(ApiClient.Response::status).toList();
        assertThat(statuses).as("no fault, whoever is first: %s",
                        answers.stream().map(ApiClient.Response::body).toList())
                .allSatisfy(status -> assertThat(status).isLessThan(500));
        assertThat(statuses.stream().filter(status -> status < 300).count())
                .as("both invoices are saved").isEqualTo(2);

        List<Integer> numbers = db.sql("""
                        SELECT sequence FROM invoices WHERE year = :year ORDER BY sequence
                        """)
                .param("year", year)
                .query(Integer.class)
                .list();
        assertThat(numbers).as("no number twice").doesNotHaveDuplicates();
        assertThat(highestSequence(year)).as("two more numbers were taken").isEqualTo(before + 2);
        for (int i = 0; i < numbers.size(); i++) {
            assertThat(numbers.get(i)).as("no gap in the numbers of %d", year).isEqualTo(i + 1);
        }
    }

    private int highestSequence(int year) {
        return db.sql("SELECT COALESCE(MAX(sequence), 0) FROM invoices WHERE year = :year")
                .param("year", year)
                .query(Integer.class)
                .single();
    }
}
