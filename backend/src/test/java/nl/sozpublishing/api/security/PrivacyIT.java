package nl.sozpublishing.api.security;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code security} (§5.5), the privacy promises. A person may take their data with them and
 * may have it removed; what the law asks for stays. The periods in {@code docs/data-inventory.md}
 * are the periods the privacy page promises, so this test also reads that file and holds it
 * against the settings the clean-up job really uses.
 */
@ItTest
@DisplayName("Export, erasure and the periods we promise")
class PrivacyIT {

    private static final Pattern TOKEN = Pattern.compile("token=([A-Za-z0-9_-]+)");

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    @Autowired
    private SozProperties properties;

    private ApiClient newReader(String ip, String email) {
        ApiClient client = new ApiClient(port).from(ip).primeCsrf();
        Map<String, Object> form = new HashMap<>(Map.of(
                "email", email, "password", "een-goed-wachtwoord", "firstName", "Gone",
                "lastName", "Tomorrow", "role", "READER", "language", "en",
                "acceptedTerms", true, "website", ""));
        assertThat(client.post("/api/v1/auth/register", form).status()).isIn(200, 201, 202, 204);
        String body = db.sql("""
                        SELECT body_text FROM mail_outbox WHERE to_address = :email
                          AND template = 'verify-email' ORDER BY id DESC LIMIT 1
                        """)
                .param("email", email)
                .query(String.class)
                .single();
        Matcher matcher = TOKEN.matcher(body);
        assertThat(matcher.find()).isTrue();
        assertThat(client.post("/api/v1/auth/verify", Map.of("token", matcher.group(1))).status())
                .isIn(200, 202, 204);
        assertThat(client.post("/api/v1/auth/login",
                Map.of("email", email, "password", "een-goed-wachtwoord")).status()).isEqualTo(200);
        return client;
    }

    @Test
    @DisplayName("an account can be taken away, and what the law needs stays")
    void anAccountCanBeErased() {
        String email = "going-away@demo.sozpublishing.nl";
        ApiClient reader = newReader("10.85.0.1", email);
        long userId = db.sql("SELECT id FROM users WHERE email = :email").param("email", email)
                .query(Long.class).single();

        // Something of their own to leave behind.
        String book = db.sql("SELECT public_id FROM books WHERE status = 'PUBLISHED' ORDER BY id LIMIT 1")
                .query(String.class).single();
        assertThat(reader.post("/api/v1/account/favourites/" + book, Map.of()).status())
                .isIn(200, 201, 204);
        // A review needs a book this reader paid for, which this new reader has not; the row is
        // put in by hand, because what matters here is that the erasure takes it away again.
        db.sql("""
                        INSERT INTO reviews (book_id, user_id, rating, title, body, status, created_at)
                        SELECT b.id, :me, 4, 'Good', 'A good read indeed.', 'PENDING', now()
                        FROM books b WHERE b.public_id = CAST(:book AS uuid)
                        """)
                .param("me", userId)
                .param("book", book)
                .update();

        ApiClient.Response export = reader.get("/api/v1/account/export");
        assertThat(export.status()).as("the export works").isEqualTo(200);
        assertThat(export.body()).as("and holds this person").contains(email);

        int ordersBefore = count("SELECT count(*) FROM orders");
        int auditBefore = count("SELECT count(*) FROM audit_log");

        assertThat(reader.post("/api/v1/account/delete",
                Map.of("password", "een-ander-wachtwoord", "confirmed", true)).status())
                .as("the wrong password removes nothing").isEqualTo(400);
        assertThat(reader.post("/api/v1/account/delete",
                Map.of("password", "een-goed-wachtwoord", "confirmed", false)).status())
                .as("and neither does a form that was not confirmed").isEqualTo(400);

        ApiClient.Response gone = reader.post("/api/v1/account/delete",
                Map.of("password", "een-goed-wachtwoord", "confirmed", true));
        assertThat(gone.status()).as("the account goes: %s", gone.body()).isIn(200, 202, 204);

        Map<String, Object> left = db.sql("""
                        SELECT email, first_name, last_name, phone, anonymised_at, enabled
                        FROM users WHERE id = :id
                        """)
                .param("id", userId)
                .query()
                .singleRow();
        assertThat(String.valueOf(left.get("email"))).as("the address is gone")
                .isEqualTo("removed-" + userId + "@soz.invalid");
        assertThat(left.get("first_name")).as("and the name").isNull();
        assertThat(left.get("last_name")).isNull();
        assertThat(left.get("phone")).isNull();
        assertThat(left.get("anonymised_at")).as("when it happened is kept, as proof").isNotNull();

        assertThat(count("SELECT count(*) FROM reviews WHERE user_id = " + userId))
                .as("the reviews are gone").isZero();
        assertThat(count("SELECT count(*) FROM favourites WHERE user_id = " + userId))
                .as("the favourites are gone").isZero();
        assertThat(count("SELECT count(*) FROM user_tokens WHERE user_id = " + userId))
                .as("the links are gone").isZero();
        assertThat(count("SELECT count(*) FROM orders")).as("no order was removed")
                .isEqualTo(ordersBefore);
        assertThat(count("SELECT count(*) FROM audit_log")).as("the erasure itself is written down")
                .isGreaterThan(auditBefore);

        assertThat(reader.get("/api/v1/account/overview").status())
                .as("every session of that person is over").isEqualTo(401);
        ApiClient again = new ApiClient(port).from("10.85.0.2").primeCsrf();
        assertThat(again.post("/api/v1/auth/login",
                Map.of("email", email, "password", "een-goed-wachtwoord")).status())
                .as("and signing in is over too").isEqualTo(401);
    }

    @Test
    @DisplayName("the periods in docs/data-inventory.md are the periods the job uses")
    void theWrittenPeriodsAreTheRealOnes() throws IOException {
        String inventory = Files.readString(Path.of("..", "docs", "data-inventory.md"),
                StandardCharsets.UTF_8);
        Map<String, Integer> real = Map.of(
                "token-days", properties.retention().tokenDays(),
                "unpaid-order-days", properties.retention().unpaidOrderDays(),
                "declined-manuscript-days", properties.retention().declinedManuscriptDays(),
                "sent-mail-days", properties.retention().sentMailDays());
        real.forEach((setting, days) -> {
            Matcher written = Pattern.compile("soz\\.retention\\." + setting + "`[^|]*?(\\d+) days")
                    .matcher(inventory);
            assertThat(written.find()).as("%s is written down in the inventory", setting).isTrue();
            assertThat(Integer.parseInt(written.group(1)))
                    .as("%s: the inventory and the setting say the same", setting)
                    .isEqualTo(days);
        });
        assertThat(inventory).as("no period is left to a human now")
                .doesNotContain("*by hand*");
    }

    private int count(String sql) {
        return db.sql(sql).query(Integer.class).single();
    }
}
