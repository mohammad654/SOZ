package nl.sozpublishing.api.ids;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The second proof of the {@code ids} phase (§5.2): no answer of the API carries a number where
 * an id belongs. It asks Spring itself for every GET endpoint, so an endpoint added later is
 * tested too, calls each one as guest, reader, writer, staff and owner, and reads every field
 * called {@code id} or ending in {@code Id}/{@code Ids}. Such a field must be a version 4 uuid.
 */
@ItTest
@DisplayName("No answer of the API holds a numeric id")
class NoNumericIdsInJsonIT {

    static final Pattern UUID_V4 = Pattern.compile(
            "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$");

    /**
     * A link that names a record by its number, such as {@code /writer/projects/12}. The part
     * before the number must start with a letter, so a date like {@code 2026/12} is not a link.
     */
    static final Pattern NUMBERED_PATH = Pattern.compile(
            "/[a-zA-Z][a-zA-Z0-9-]*/[0-9]+(?=[/?#\\s\"']|$)");

    private static final ObjectMapper JSON = new ObjectMapper();

    /**
     * Fields that are not the id of a row (§5.2) and stay as they are: the numbers printed for
     * people, and the measurement id of the analytics account, which is a setting, not a record.
     */
    private static final Set<String> NOT_AN_ID = Set.of(
            "number", "slug", "invoiceNumber", "orderNumber", "analyticsId");

    @LocalServerPort
    private int port;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    static final Map<String, String[]> ACCOUNTS = Map.of(
            "reader", new String[]{"lezer@demo.sozpublishing.nl", "demo-reader-2026"},
            "writer", new String[]{"schrijver@demo.sozpublishing.nl", "demo-writer-2026"},
            "staff", new String[]{"redactie@demo.sozpublishing.nl", "demo-staff-2026"},
            "owner", new String[]{"eigenaar@demo.sozpublishing.nl", "demo-owner-2026"});

    ApiClient signedIn(String role) {
        ApiClient client = new ApiClient(port).primeCsrf();
        if (!"guest".equals(role)) {
            String[] account = ACCOUNTS.get(role);
            ApiClient.Response login = client.post("/api/v1/auth/login",
                    Map.of("email", account[0], "password", account[1]));
            assertThat(login.status()).as("%s signs in: %s", role, login.body()).isEqualTo(200);
        }
        return client;
    }

    /** Every GET endpoint of the API that needs no path variable. */
    List<String> plainGetPaths() {
        Set<String> paths = new LinkedHashSet<>();
        handlerMapping.getHandlerMethods().forEach((info, method) -> {
            boolean isGet = info.getMethodsCondition().getMethods().isEmpty()
                    || info.getMethodsCondition().getMethods().stream()
                    .anyMatch(m -> "GET".equals(m.name()));
            if (!isGet) {
                return;
            }
            info.getPatternValues().stream()
                    .filter(p -> p.startsWith("/api/v1/"))
                    .filter(p -> !p.contains("{") && !p.contains("*"))
                    .forEach(paths::add);
        });
        return new ArrayList<>(paths);
    }

    @Test
    @DisplayName("every GET endpoint, for every role")
    void noGetAnswerHoldsANumericId() {
        List<String> paths = plainGetPaths();
        assertThat(paths).as("GET endpoints without a path variable").isNotEmpty();

        List<String> wrong = new ArrayList<>();
        List<String> seen = new ArrayList<>();
        for (String role : List.of("guest", "reader", "writer", "staff", "owner")) {
            ApiClient client = signedIn(role);
            for (String path : paths) {
                ApiClient.Response answer = client.get(path);
                seen.add(answer.status() + " " + role + " " + path);
                // An endpoint that falls over hides whatever it would have answered, so a fault is
                // a finding of this test as much as a number is.
                if (answer.status() >= 500) {
                    wrong.add(answer.status() + " " + role + " GET " + path);
                }
                if (!answer.isOk() || answer.body() == null || answer.body().isBlank()) {
                    continue;
                }
                String contentType = answer.header("Content-Type");
                if (contentType == null || !contentType.contains("json")) {
                    continue;
                }
                scan(JSON.readTree(answer.body()), role + " GET " + path, wrong);
            }
        }
        report("ids-get-scan.txt", seen);
        report("ids-get-numeric.txt", wrong);
        assertThat(wrong).as("fields that hold a number instead of a uuid; "
                + "the whole list is in go-live/logs/ids-get-numeric.txt").isEmpty();
    }

    /** Writes what was called, so the coverage list can be filled in from a real run. */
    static void report(String name, List<String> lines) {
        try {
            java.nio.file.Path out = java.nio.file.Path.of("..", "go-live", "logs", name);
            java.nio.file.Files.createDirectories(out.getParent());
            java.nio.file.Files.write(out, lines);
        } catch (java.io.IOException e) {
            throw new IllegalStateException("Could not write " + name, e);
        }
    }

    static void scan(JsonNode node, String where, List<String> wrong) {
        if (node == null) {
            return;
        }
        if (node.isArray()) {
            for (JsonNode child : node) {
                scan(child, where, wrong);
            }
            return;
        }
        if (!node.isObject()) {
            return;
        }
        node.propertyStream().forEach(property -> {
            String name = property.getKey();
            JsonNode value = property.getValue();
            if (looksLikeId(name)) {
                checkIdValue(name, value, where, wrong);
            }
            if (value.isString()) {
                Matcher link = NUMBERED_PATH.matcher(value.stringValue());
                if (link.find()) {
                    wrong.add(where + " → " + name + " = " + link.group());
                }
            }
            scan(value, where + " → " + name, wrong);
        });
    }

    static boolean looksLikeId(String name) {
        if (NOT_AN_ID.contains(name)) {
            return false;
        }
        return "id".equals(name) || name.endsWith("Id") || name.endsWith("Ids");
    }

    private static void checkIdValue(String name, JsonNode value, String where, List<String> wrong) {
        if (value.isNull()) {
            return;
        }
        if (value.isArray()) {
            for (JsonNode child : value) {
                checkIdValue(name, child, where, wrong);
            }
            return;
        }
        if (!value.isString() || !UUID_V4.matcher(value.stringValue()).matches()) {
            wrong.add(where + " → " + name + " = " + value);
        }
    }
}
