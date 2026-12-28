package nl.sozpublishing.api.ids;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The third proof of the {@code ids} phase (§5.2): a number, somebody else's id or rubbish in the
 * place of an id is refused cleanly. Every endpoint with a path variable is called as the owner,
 * who may see the most, with {@code 1}, {@code 2}, the id of a record of another kind, and a word
 * that is no id at all. The answer must be a refusal — never a 500, and never an answer with
 * content, because that would mean the id was read as a number.
 */
@ItTest
@DisplayName("A number or rubbish in the place of an id is refused")
class StrangeIdsAreRefusedIT {

    /** The payments of the provider are out of scope for this run (§2.8). */
    private static final List<String> OUT_OF_SCOPE = List.of("/webhooks/", "/test-payments");

    /** What a refusal may look like. Anything else, an answer or a fault, is a finding. */
    private static final Set<Integer> CLEAN_REFUSALS =
            Set.of(400, 401, 403, 404, 405, 409, 415, 422, 429);

    @LocalServerPort
    private int port;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @Autowired
    private JdbcClient db;

    /** Every endpoint that names a record in its address, with the method it answers. */
    private List<String[]> pathsWithVariables() {
        Set<String> seen = new LinkedHashSet<>();
        List<String[]> calls = new ArrayList<>();
        handlerMapping.getHandlerMethods().forEach((info, method) -> {
            Set<org.springframework.web.bind.annotation.RequestMethod> methods =
                    info.getMethodsCondition().getMethods();
            String verb = methods.isEmpty() ? "GET" : methods.iterator().next().name();
            info.getPatternValues().stream()
                    .filter(pattern -> pattern.startsWith("/api/v1/"))
                    .filter(pattern -> pattern.contains("{") && !pattern.contains("*"))
                    .filter(pattern -> OUT_OF_SCOPE.stream().noneMatch(pattern::contains))
                    .filter(pattern -> seen.add(verb + " " + pattern))
                    .forEach(pattern -> calls.add(new String[]{verb, pattern}));
        });
        return calls;
    }

    @Test
    @DisplayName("every endpoint that names a record in its address")
    void strangeIdsNeverGiveAnAnswer() {
        List<String[]> calls = pathsWithVariables();
        assertThat(calls).as("endpoints with a path variable").isNotEmpty();

        // A real uuid, but of an invoice line, which no address of the API ever names: so every
        // endpoint sees a well formed id that belongs to a record of another kind.
        UUID ofAnotherKind = db.sql("SELECT public_id FROM invoice_lines ORDER BY id LIMIT 1")
                .query(UUID.class)
                .single();
        List<String> probes = List.of("1", "2", ofAnotherKind.toString(),
                UUID.randomUUID().toString(), "rubbish");

        ApiClient client = new ApiClient(port).primeCsrf();
        ApiClient.Response login = client.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"));
        assertThat(login.status()).as("the owner signs in: %s", login.body()).isEqualTo(200);

        List<String> wrong = new ArrayList<>();
        List<String> seen = new ArrayList<>();
        for (String[] call : calls) {
            for (String probe : probes) {
                String path = call[1].replaceAll("\\{[^}]+}", probe);
                ApiClient.Response answer = client.send(call[0], path, Map.of());
                seen.add(answer.status() + " " + call[0] + " " + path);
                if (!CLEAN_REFUSALS.contains(answer.status())) {
                    wrong.add(answer.status() + " " + call[0] + " " + path);
                }
            }
        }
        NoNumericIdsInJsonIT.report("ids-strange-scan.txt", seen);
        NoNumericIdsInJsonIT.report("ids-strange-wrong.txt", wrong);
        assertThat(wrong).as("addresses that answered instead of refusing a strange id; "
                + "the whole list is in go-live/logs/ids-strange-wrong.txt").isEmpty();
    }

    @Test
    @DisplayName("somebody else's record is not found, however well formed its id")
    void someoneElsesRecordIsNotFound() {
        // A project of a writer who is not the one signing in. Its id is a real uuid, so only the
        // ownership in the query itself can keep it away.
        UUID someoneElses = db.sql("""
                        SELECT p.public_id FROM projects p
                        JOIN authors a ON a.id = p.author_id
                        WHERE a.user_id IS NULL OR a.user_id <> (
                                SELECT id FROM users WHERE email = :me)
                        ORDER BY p.id LIMIT 1
                        """)
                .param("me", "schrijver@demo.sozpublishing.nl")
                .query(UUID.class)
                .single();

        ApiClient writer = new ApiClient(port).primeCsrf();
        ApiClient.Response login = writer.post("/api/v1/auth/login",
                Map.of("email", "schrijver@demo.sozpublishing.nl", "password", "demo-writer-2026"));
        assertThat(login.status()).as("the writer signs in: %s", login.body()).isEqualTo(200);

        List<String> wrong = new ArrayList<>();
        for (String[] call : pathsWithVariables()) {
            if (!call[1].startsWith("/api/v1/writer/")) {
                continue;
            }
            String path = call[1].replaceAll("\\{[^}]+}", someoneElses.toString());
            // A body that passes validation, so the answer is about the record and not the form.
            ApiClient.Response answer = writer.send(call[0], path,
                    Map.of("approve", true, "comment", "go-live check"));
            if (answer.status() != 404) {
                wrong.add(answer.status() + " " + call[0] + " " + path);
            }
        }
        ApiClient.Response byParameter =
                writer.get("/api/v1/writer/documents?projectId=" + someoneElses);
        if (byParameter.status() != 404) {
            wrong.add(byParameter.status() + " GET /api/v1/writer/documents?projectId");
        }
        assertThat(wrong).as("writer addresses that did not answer 404 for another writer's record")
                .isEmpty();
    }
}
