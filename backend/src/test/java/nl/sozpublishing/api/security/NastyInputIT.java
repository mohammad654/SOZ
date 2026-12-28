package nl.sozpublishing.api.security;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.core.MethodParameter;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code security} (§5.5), the input. Every search, filter and sort of the API is fed SQL
 * characters, a script, a path, a very long text and numbers that are negative, zero or absurd.
 * The parameters are read from the endpoints themselves, so a new one is tested the day it is
 * written. Nothing may fail with a 5xx, no answer may carry a word of the database, and the data
 * must be whole afterwards.
 */
@ItTest
@DisplayName("Nasty input in every search, filter and sort")
class NastyInputIT {

    private static final List<String> OUT_OF_SCOPE = List.of("/webhooks/", "/test-payments");

    private static final List<String> PROBES = List.of(
            "' OR 1=1--",
            "\"; DROP TABLE users; --",
            "1) UNION SELECT NULL, NULL--",
            "<script>alert(1)</script>",
            "../../etc/passwd",
            "-1",
            "0",
            "99999999999999999999",
            "x".repeat(5000));

    /** Words that would mean the database itself answered the visitor. */
    private static final List<String> NEVER_IN_AN_ANSWER = List.of(
            "org.postgresql", "SQLException", "syntax error at or near", "ERROR: ",
            "relation \"", "nl.sozpublishing.api", "at java.base/");

    private static final Set<Integer> CLEAN = Set.of(200, 204, 400, 401, 403, 404, 405, 415, 422, 429);

    @LocalServerPort
    private int port;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @Autowired
    private JdbcClient db;

    /** Every GET that names no record, with the request parameters it reads. */
    private List<String[]> searchesAndFilters() {
        DefaultParameterNameDiscoverer names = new DefaultParameterNameDiscoverer();
        Set<String> seen = new LinkedHashSet<>();
        List<String[]> calls = new ArrayList<>();
        handlerMapping.getHandlerMethods().forEach((info, handler) -> {
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            if (!methods.isEmpty() && !methods.contains(RequestMethod.GET)) {
                return;
            }
            List<String> parameters = parametersOf(handler, names);
            if (parameters.isEmpty()) {
                return;
            }
            info.getPatternValues().stream()
                    .filter(pattern -> pattern.startsWith("/api/v1/"))
                    .filter(pattern -> !pattern.contains("{") && !pattern.contains("*"))
                    .filter(pattern -> OUT_OF_SCOPE.stream().noneMatch(pattern::contains))
                    .filter(seen::add)
                    .forEach(pattern -> parameters.forEach(
                            parameter -> calls.add(new String[]{pattern, parameter})));
        });
        return calls;
    }

    private List<String> parametersOf(HandlerMethod handler, DefaultParameterNameDiscoverer names) {
        List<String> parameters = new ArrayList<>();
        for (MethodParameter parameter : handler.getMethodParameters()) {
            RequestParam annotation = parameter.getParameterAnnotation(RequestParam.class);
            if (annotation == null) {
                continue;
            }
            String name = !annotation.name().isBlank() ? annotation.name()
                    : !annotation.value().isBlank() ? annotation.value() : null;
            if (name == null) {
                parameter.initParameterNameDiscovery(names);
                name = parameter.getParameterName();
            }
            if (name != null && !"file".equals(name)) {
                parameters.add(name);
            }
        }
        return parameters;
    }

    @Test
    @DisplayName("is answered cleanly, tells nothing of the database and changes no data")
    void everySearchFilterAndSortHoldsAgainstNastyInput() throws IOException {
        List<String[]> calls = searchesAndFilters();
        assertThat(calls).as("searches, filters and sorts").hasSizeGreaterThan(40);

        Map<String, Integer> before = rowCounts();

        ApiClient owner = new ApiClient(port).from("10.82.0.1").primeCsrf();
        assertThat(owner.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"))
                .status()).isEqualTo(200);

        List<String> wrong = new ArrayList<>();
        List<String> lines = new ArrayList<>();
        for (String[] call : calls) {
            for (String probe : PROBES) {
                String path = call[0] + "?" + call[1] + "="
                        + URLEncoder.encode(probe, StandardCharsets.UTF_8);
                ApiClient.Response answer = owner.get(path);
                String what = answer.status() + " " + call[0] + "?" + call[1] + "="
                        + probe.substring(0, Math.min(probe.length(), 30));
                lines.add(what);
                if (!CLEAN.contains(answer.status())) {
                    wrong.add(what);
                }
                for (String word : NEVER_IN_AN_ANSWER) {
                    if (answer.body() != null && answer.body().contains(word)) {
                        wrong.add(what + " — the answer holds \"" + word + "\"");
                    }
                }
            }
        }

        Path file = Path.of("..", "go-live", "logs", "security-input.txt");
        Files.createDirectories(file.getParent());
        Files.write(file, lines);

        assertThat(wrong).as("searches that failed or said too much; "
                + "the whole list is in go-live/logs/security-input.txt").isEmpty();
        assertThat(rowCounts()).as("no row was added or lost by a search").isEqualTo(before);
    }

    @Test
    @DisplayName("and a field that the server owns is never taken from the request")
    void theServerKeepsTheFieldsThatAreItsOwn() {
        ApiClient visitor = new ApiClient(port).from("10.82.0.2").primeCsrf();

        // The price of a quotation comes from the book, never from the request.
        Map<String, Object> book = db.sql("""
                        SELECT public_id, price FROM books
                        WHERE status = 'PUBLISHED' AND stock > 0 ORDER BY id LIMIT 1
                        """)
                .query()
                .singleRow();
        Map<String, Object> form = new java.util.LinkedHashMap<>();
        form.put("items", List.of(Map.of("bookId", book.get("public_id").toString(), "quantity", 2,
                "price", "0.01", "lineTotal", "0.01")));
        form.put("email", "nasty-quote@demo.sozpublishing.nl");
        form.put("firstName", "Nasty");
        form.put("lastName", "Buyer");
        form.put("addressLine1", "Teststraat 1");
        form.put("postalCode", "1011AA");
        form.put("city", "Amsterdam");
        form.put("country", "NL");
        form.put("language", "en");
        form.put("website", "");
        // Fields the server owns, sent along on purpose; they must all be ignored.
        form.put("total", "0.01");
        form.put("status", "PAID");
        form.put("discountAmount", "999.99");
        ApiClient.Response quote = visitor.post("/api/v1/public/quotes", form);
        assertThat(quote.status()).as("a quotation: %s", quote.body()).isIn(200, 201, 202);
        Map<String, Object> saved = db.sql("""
                        SELECT status, items_total FROM orders
                        WHERE email = :email ORDER BY id DESC LIMIT 1
                        """)
                .param("email", "nasty-quote@demo.sozpublishing.nl")
                .query()
                .singleRow();
        assertThat(saved.get("status")).as("a quotation is never paid because the request says so")
                .isEqualTo("QUOTE");
        assertThat(((java.math.BigDecimal) saved.get("items_total")))
                .as("the server works out the price from the book")
                .isEqualByComparingTo(((java.math.BigDecimal) book.get("price")).multiply(
                        java.math.BigDecimal.valueOf(2)));

        // A review is never approved by the one who writes it.
        ApiClient reader = new ApiClient(port).from("10.82.0.3").primeCsrf();
        assertThat(reader.post("/api/v1/auth/login",
                Map.of("email", "lezer@demo.sozpublishing.nl", "password", "demo-reader-2026"))
                .status()).isEqualTo(200);
        // A review is only possible for a book the reader has paid for, so the fixture asks for
        // one of their own orders and for a book they have not written about yet.
        String other = db.sql("""
                        SELECT b.public_id FROM books b
                        JOIN order_items i ON i.book_id = b.id
                        JOIN orders o ON o.id = i.order_id
                        JOIN users u ON u.id = o.user_id
                        WHERE u.email = 'lezer@demo.sozpublishing.nl' AND o.paid_at IS NOT NULL
                          AND NOT EXISTS (SELECT 1 FROM reviews r
                                          WHERE r.book_id = b.id AND r.user_id = u.id)
                        ORDER BY b.id LIMIT 1
                        """)
                .query(String.class)
                .single();
        ApiClient.Response review = reader.post("/api/v1/account/reviews", Map.of(
                "bookId", other, "rating", 5, "title", "<script>alert(1)</script>",
                "body", "A fine book. <img src=x onerror=alert(1)>",
                "status", "APPROVED", "approved", true, "userId", 1));
        assertThat(review.status()).as("a review: %s", review.body()).isIn(200, 201, 202, 204);
        Map<String, Object> stored = db.sql("""
                        SELECT status, user_id, title FROM reviews
                        WHERE user_id = 4 ORDER BY id DESC LIMIT 1
                        """)
                .query()
                .singleRow();
        assertThat(stored.get("status")).as("staff decides on a review, not the writer of it")
                .isNotEqualTo("APPROVED");
        assertThat(stored.get("user_id")).as("a review belongs to the one who signed in")
                .isEqualTo(4L);
        assertThat(String.valueOf(stored.get("title"))).as("the words are kept as words")
                .contains("<script>");

        // A number that makes no sense is refused, not worked with.
        for (Object quantity : List.of(-1, 0, 100000, 2147483647L)) {
            Map<String, Object> sillyForm = new java.util.LinkedHashMap<>(form);
            sillyForm.remove("total");
            sillyForm.remove("status");
            sillyForm.remove("discountAmount");
            sillyForm.put("items", List.of(Map.of("bookId", book.get("public_id").toString(),
                    "quantity", quantity)));
            ApiClient.Response silly = visitor.post("/api/v1/public/quotes", sillyForm);
            assertThat(silly.status()).as("a quantity of %s: %s", quantity, silly.body())
                    .isIn(400, 409, 422, 429);
        }
    }

    private Map<String, Integer> rowCounts() {
        return db.sql("""
                        SELECT (SELECT count(*) FROM users) AS users,
                               (SELECT count(*) FROM books) AS books,
                               (SELECT count(*) FROM orders) AS orders,
                               (SELECT count(*) FROM reviews) AS reviews,
                               (SELECT count(*) FROM projects) AS projects
                        """)
                .query((rs, rowNum) -> Map.of(
                        "users", rs.getInt("users"),
                        "books", rs.getInt("books"),
                        "orders", rs.getInt("orders"),
                        "reviews", rs.getInt("reviews"),
                        "projects", rs.getInt("projects")))
                .single();
    }
}
