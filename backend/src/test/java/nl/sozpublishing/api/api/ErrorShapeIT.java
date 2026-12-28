package nl.sozpublishing.api.api;

import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.json.JsonMapper;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code api} (§5.7, last line): every refusal, whatever went wrong and wherever it came
 * from, answers in the one shape of RFC 9457 and carries a code. The second test holds the other
 * half of that promise: the English site has a sentence for every code the server can send, so a
 * visitor never sees a bare code.
 */
@ItTest
@DisplayName("Every refusal has the same shape")
class ErrorShapeIT {

    private static final String PROBLEM_TYPE = "https://sozpublishing.nl/problems/";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient signIn(String ip, String email, String password) {
        ApiClient client = new ApiClient(port).from(ip).primeCsrf();
        ApiClient.Response login = client.post("/api/v1/auth/login",
                Map.of("email", email, "password", password));
        assertThat(login.status()).as("%s signs in: %s", email, login.body()).isEqualTo(200);
        return client;
    }

    /** Every key of the English file, flattened to the dotted form the frontend asks for. */
    private static Set<String> englishKeys() throws java.io.IOException {
        String json = Files.readString(Path.of("..", "frontend", "public", "i18n", "en.json"),
                StandardCharsets.UTF_8);
        Map<String, Object> tree = JsonMapper.builder().build()
                .readValue(json, new tools.jackson.core.type.TypeReference<>() {
                });
        Set<String> keys = new TreeSet<>();
        collect("", tree, keys);
        return keys;
    }

    @SuppressWarnings("unchecked")
    private static void collect(String prefix, Map<String, Object> tree, Set<String> keys) {
        tree.forEach((name, value) -> {
            String key = prefix.isEmpty() ? name : prefix + "." + name;
            if (value instanceof Map<?, ?> map) {
                collect(key, (Map<String, Object>) map, keys);
            } else {
                keys.add(key);
            }
        });
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object value) {
        return (Map<String, Object>) value;
    }

    private static List<String> everyCode() throws IllegalAccessException {
        List<String> codes = new ArrayList<>();
        for (Field field : ErrorCodes.class.getDeclaredFields()) {
            if (Modifier.isStatic(field.getModifiers()) && field.getType() == String.class) {
                codes.add((String) field.get(null));
            }
        }
        return codes;
    }

    @Test
    @DisplayName("the body always holds type, title, status, detail, instance and a code")
    void everyRefusalLooksTheSame() throws java.io.IOException {
        ApiClient guest = new ApiClient(port).from("10.95.0.1").primeCsrf();
        ApiClient reader = signIn("10.95.0.2", "lezer@demo.sozpublishing.nl", "demo-reader-2026");
        ApiClient staff = signIn("10.95.0.3", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        ApiClient owner = signIn("10.95.0.4", "eigenaar@demo.sozpublishing.nl", "demo-owner-2026");

        String soldBook = db.sql("""
                        SELECT b.public_id FROM books b
                        WHERE EXISTS (SELECT 1 FROM sales s WHERE s.book_id = b.id)
                        LIMIT 1""").query(String.class).single();

        // Each row: what is asked for, the answer, and the status it has to carry.
        Map<String, ApiClient.Response> refusals = new LinkedHashMap<>();
        Map<String, Integer> expected = new LinkedHashMap<>();

        refusals.put("no session", guest.get("/api/v1/account/profile"));
        expected.put("no session", 401);
        refusals.put("the wrong role", reader.get("/api/v1/admin/books"));
        expected.put("the wrong role", 403);
        refusals.put("a page that is not there", guest.get("/api/v1/public/books/nothing-at-all"));
        expected.put("a page that is not there", 404);
        refusals.put("a form with a blank field", staff.post("/api/v1/admin/genres",
                Map.of("slug", "", "name", Map.of("en", "Nameless"))));
        expected.put("a form with a blank field", 400);
        refusals.put("a value the server does not know", staff.post("/api/v1/admin/stock/movements",
                Map.of("bookId", soldBook, "quantity", 1, "reason", "WHATEVER")));
        expected.put("a value the server does not know", 400);
        refusals.put("the wrong password", new ApiClient(port).from("10.95.0.5").primeCsrf()
                .post("/api/v1/auth/login",
                        Map.of("email", "lezer@demo.sozpublishing.nl", "password", "not-the-one")));
        expected.put("the wrong password", 401);
        refusals.put("a reset link that was made up", new ApiClient(port).from("10.95.0.6").primeCsrf()
                .post("/api/v1/auth/reset",
                        Map.of("token", UUID.randomUUID().toString(), "password", "Aardbei-2026-zon")));
        expected.put("a reset link that was made up", 400);
        refusals.put("a book that is still in use", owner.delete("/api/v1/admin/books/" + soldBook));
        expected.put("a book that is still in use", 409);
        refusals.put("an id that is not an id", staff.get("/api/v1/admin/books/not-a-uuid"));
        expected.put("an id that is not an id", 400);
        refusals.put("a method the address does not have",
                guest.send("DELETE", "/api/v1/public/books", null));
        expected.put("a method the address does not have", 405);
        refusals.put("a request without a period",
                owner.get("/api/v1/owner/finance/sales"));
        expected.put("a request without a period", 400);

        Set<String> keys = englishKeys();
        List<String> seen = new ArrayList<>();
        refusals.forEach((what, answer) -> {
            String body = answer.body();
            assertThat(answer.status()).as("%s: %s", what, body).isEqualTo(expected.get(what));
            assertThat(answer.headerValues("Content-Type").toString())
                    .as("%s answers as a problem", what).contains("problem+json");

            Map<String, Object> problem = answer.json();
            assertThat(problem).as("%s: %s", what, body)
                    .containsKeys("type", "title", "status", "detail", "instance", "code");
            assertThat(String.valueOf(problem.get("type"))).as("%s names its type", what)
                    .startsWith(PROBLEM_TYPE);
            assertThat(problem.get("status")).as("%s repeats its status", what)
                    .isEqualTo(expected.get(what));
            assertThat(String.valueOf(problem.get("instance"))).as("%s names the address", what)
                    .startsWith("/api/v1/");
            String code = String.valueOf(problem.get("code"));
            assertThat(code).as("%s carries a code", what).isNotBlank().isNotEqualTo("null");
            assertThat(String.valueOf(problem.get("type"))).as("%s: type and code agree", what)
                    .isEqualTo(PROBLEM_TYPE + code);
            assertThat(keys).as("%s: the English site can say %s", what, code)
                    .contains("error." + code);
            assertThat(body).as("%s says nothing about the inside: %s", what, body)
                    .doesNotContain("nl.sozpublishing.api", "Exception", "at java.base/",
                            "org.postgresql", "SELECT ", "jakarta.");

            Object fields = problem.get("fieldErrors");
            if (fields != null) {
                assertThat(fields).as("%s: the field errors are a list", what).isInstanceOf(List.class);
                for (Object one : (List<?>) fields) {
                    assertThat(one).as("%s: a field error is an object", what).isInstanceOf(Map.class);
                    Map<String, Object> problemField = asMap(one);
                    assertThat(problemField.keySet()).as("%s: a field error names a field and a code", what)
                            .contains("field", "code");
                    assertThat(String.valueOf(problemField.get("field")))
                            .as("%s: the field has a plain name", what).matches("[A-Za-z0-9.\\[\\]]+");
                    assertThat(keys).as("%s: the English site can say field %s", what,
                                    problemField.get("code"))
                            .contains("error.field." + problemField.get("code"));
                }
            }
            seen.add(what + " -> " + answer.status() + " " + code);
        });

        assertThat(seen).hasSize(refusals.size());
    }

    @Test
    @DisplayName("and the English site has a sentence for every code the server can send")
    void everyCodeHasEnglishWords() throws Exception {
        Set<String> keys = englishKeys();
        Set<String> missing = new LinkedHashSet<>();
        for (String code : everyCode()) {
            if (!keys.contains("error." + code)) {
                missing.add(code);
            }
        }
        assertThat(missing).as("codes without English words").isEmpty();

        // The codes of a single field, which the form shows next to the input itself.
        for (String fieldCode : List.of("required", "invalid", "length", "unknown")) {
            assertThat(keys).as("a field that is %s", fieldCode).contains("error.field." + fieldCode);
        }
    }
}
