package nl.sozpublishing.api.security;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code security} (§5.5), the access table. Every endpoint of the API is called as a guest,
 * a reader, a writer, staff and the owner. The table below says who may reach what; it is written
 * here on purpose, so that a change in {@code SecurityConfig} that opens a door shows up as a
 * failing test instead of as a quiet new permission.
 *
 * <p>Only the refusals are called with a changing method: a caller who may not reach an address is
 * stopped by the filter chain, long before anything is written. Where a caller may reach it, only
 * {@code GET} is used, so no test changes data of its own.
 */
@ItTest
@DisplayName("Who may reach what")
class AccessTableIT {

    /** The payments of the provider are out of scope for this run (§2.8). */
    private static final List<String> OUT_OF_SCOPE = List.of("/webhooks/", "/test-payments");

    private enum Caller {
        GUEST(null, null),
        READER("lezer@demo.sozpublishing.nl", "demo-reader-2026"),
        WRITER("schrijver@demo.sozpublishing.nl", "demo-writer-2026"),
        STAFF("redactie@demo.sozpublishing.nl", "demo-staff-2026"),
        OWNER("eigenaar@demo.sozpublishing.nl", "demo-owner-2026");

        private final String email;
        private final String password;

        Caller(String email, String password) {
            this.email = email;
            this.password = password;
        }
    }

    @LocalServerPort
    private int port;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    /** The rule of §11, written out: who may reach an address, by the start of that address. */
    private Set<Caller> mayReach(String path) {
        if (path.startsWith("/api/v1/public/") || path.equals("/api/v1/auth/me")
                || path.equals("/api/v1/auth/register") || path.equals("/api/v1/auth/verify")
                || path.equals("/api/v1/auth/login") || path.equals("/api/v1/auth/forgot")
                || path.equals("/api/v1/auth/reset")) {
            return Set.of(Caller.values());
        }
        if (path.equals("/api/v1/auth/logout") || path.startsWith("/api/v1/account/")) {
            return Set.of(Caller.READER, Caller.WRITER, Caller.STAFF, Caller.OWNER);
        }
        if (path.startsWith("/api/v1/writer/")) {
            return Set.of(Caller.WRITER);
        }
        if (path.startsWith("/api/v1/admin/")) {
            return Set.of(Caller.STAFF, Caller.OWNER);
        }
        if (path.startsWith("/api/v1/owner/")) {
            return Set.of(Caller.OWNER);
        }
        return Set.of();
    }

    private List<String[]> endpoints() {
        Set<String> seen = new LinkedHashSet<>();
        List<String[]> calls = new ArrayList<>();
        handlerMapping.getHandlerMethods().forEach((info, method) -> {
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            String verb = methods.isEmpty() ? "GET" : methods.iterator().next().name();
            info.getPatternValues().stream()
                    .filter(pattern -> pattern.startsWith("/api/v1/"))
                    .filter(pattern -> !pattern.contains("*"))
                    .filter(pattern -> OUT_OF_SCOPE.stream().noneMatch(pattern::contains))
                    .filter(pattern -> seen.add(verb + " " + pattern))
                    .forEach(pattern -> calls.add(new String[]{verb, pattern}));
        });
        calls.sort((one, two) -> (one[1] + one[0]).compareTo(two[1] + two[0]));
        return calls;
    }

    private ApiClient signIn(Caller caller) {
        ApiClient client = new ApiClient(port).from("10.80.0." + (caller.ordinal() + 1)).primeCsrf();
        if (caller.email != null) {
            ApiClient.Response login = client.post("/api/v1/auth/login",
                    Map.of("email", caller.email, "password", caller.password));
            assertThat(login.status()).as("%s signs in: %s", caller, login.body()).isEqualTo(200);
        }
        return client;
    }

    @Test
    @DisplayName("as a guest, a reader, a writer, staff and the owner")
    void everyEndpointAnswersOnlyToWhoMayReachIt() throws java.io.IOException {
        List<String[]> calls = endpoints();
        assertThat(calls).as("endpoints").hasSizeGreaterThan(150);

        Map<Caller, ApiClient> clients = new LinkedHashMap<>();
        for (Caller caller : Caller.values()) {
            clients.put(caller, signIn(caller));
        }

        List<String> lines = new ArrayList<>();
        List<String> wrong = new ArrayList<>();
        for (String[] call : calls) {
            String verb = call[0];
            String pattern = call[1];
            String path = pattern.replaceAll("\\{[^}]+}", UUID.randomUUID().toString());
            Set<Caller> allowed = mayReach(pattern);
            for (Caller caller : Caller.values()) {
                boolean mayReach = allowed.contains(caller);
                if (mayReach && !"GET".equals(verb)) {
                    // Allowed and changing: not called, because the test must change nothing.
                    continue;
                }
                ApiClient.Response answer = clients.get(caller).send(verb, path, Map.of());
                lines.add("%s %s %s %s".formatted(answer.status(), caller, verb, path));
                if (mayReach) {
                    if (answer.status() == 401 || answer.status() == 403) {
                        wrong.add("%s may reach %s %s but was refused with %d"
                                .formatted(caller, verb, path, answer.status()));
                    }
                } else {
                    int wanted = caller == Caller.GUEST ? 401 : 403;
                    if (answer.status() != wanted) {
                        wrong.add("%s may not reach %s %s: wanted %d, got %d"
                                .formatted(caller, verb, path, wanted, answer.status()));
                    }
                }
            }
        }

        // Nobody listed the address, so it is refused, whoever asks.
        for (String unlisted : List.of("/api/v1/nothing-here", "/api/v1/admin", "/api/v1/owner",
                "/actuator/env", "/actuator/info", "/actuator/beans", "/api/v2/books")) {
            for (Caller caller : Caller.values()) {
                ApiClient.Response answer = clients.get(caller).get(unlisted);
                lines.add("%s %s GET %s".formatted(answer.status(), caller, unlisted));
                if (answer.status() == 200) {
                    wrong.add("%s reached the unlisted address %s".formatted(caller, unlisted));
                }
            }
        }

        Path file = Path.of("..", "go-live", "logs", "security-access-table.txt");
        Files.createDirectories(file.getParent());
        Files.write(file, lines);
        assertThat(wrong).as("doors that are open or shut to the wrong person; "
                + "the whole table is in go-live/logs/security-access-table.txt").isEmpty();
    }
}
