package nl.sozpublishing.api.email;

import nl.sozpublishing.api.common.mail.OutboxSender;
import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItDatabaseConfig;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code email} (§5.4): the mail server is away. Sending is switched on here, but it points
 * at a port where nothing listens, so no mail can leave this machine. The page must still work,
 * the mail must be tried again, and after the fifth try the admin must see it and be able to send
 * it once more.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "soz.mail.enabled=true",
        "soz.mail.max-attempts=5",
        "spring.mail.host=127.0.0.1",
        "spring.mail.port=2",
        "spring.mail.properties.mail.smtp.connectiontimeout=400",
        "spring.mail.properties.mail.smtp.timeout=400",
        "spring.mail.properties.mail.smtp.writetimeout=400"
})
@ActiveProfiles("it")
@Import(ItDatabaseConfig.class)
@DisplayName("Mail with the mail server away")
class MailThatFailsIT {

    private static final int MAX_ATTEMPTS = 5;

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    @Autowired
    private OutboxSender sender;

    @Test
    @DisplayName("is tried five times, then waits for the admin, who can send it again")
    void mailIsTriedAgainAndTheAdminCanSendIt() {
        String reader = "lezer@demo.sozpublishing.nl";

        // The page works even though the mail will not go out: the mail waits in the table.
        ApiClient visitor = new ApiClient(port).from("10.71.0.1").primeCsrf();
        ApiClient.Response asked = visitor.post("/api/v1/auth/forgot",
                Map.of("email", reader, "language", "en", "website", ""));
        assertThat(asked.status()).as("asking for a new password: %s", asked.body()).isIn(200, 202, 204);

        Long id = db.sql("""
                        SELECT id FROM mail_outbox WHERE to_address = :email AND template = 'reset-password'
                        ORDER BY id DESC LIMIT 1
                        """)
                .param("email", reader)
                .query(Long.class)
                .single();
        String bodyBefore = textOf(id);
        assertThat(bodyBefore).as("the mail that is waiting holds its link").contains("token=");

        for (int round = 0; round < MAX_ATTEMPTS + 1 && attempts(id) < MAX_ATTEMPTS; round++) {
            sender.sendPending();
        }

        assertThat(attempts(id)).as("tries").isGreaterThanOrEqualTo(MAX_ATTEMPTS);
        assertThat(db.sql("SELECT sent_at FROM mail_outbox WHERE id = :id").param("id", id)
                .query(java.time.Instant.class).optional())
                .as("nothing was sent, so nothing may say it was").isEmpty();
        assertThat(db.sql("SELECT last_error FROM mail_outbox WHERE id = :id").param("id", id)
                .query(String.class).single())
                .as("why it failed is written down").isNotBlank();
        assertThat(textOf(id)).as("a mail that never went out keeps its words, so it can be sent again")
                .isEqualTo(bodyBefore);

        // The admin sees it under Mail.
        String publicId = db.sql("SELECT public_id FROM mail_outbox WHERE id = :id").param("id", id)
                .query(String.class).single();
        ApiClient staff = new ApiClient(port).from("10.71.0.2").primeCsrf();
        assertThat(staff.post("/api/v1/auth/login",
                Map.of("email", "redactie@demo.sozpublishing.nl", "password", "demo-staff-2026")).status())
                .isEqualTo(200);
        ApiClient.Response queue = staff.get("/api/v1/admin/mail");
        assertThat(queue.status()).isEqualTo(200);
        assertThat(queue.body()).as("the stuck mail is on the admin's screen").contains(publicId);

        // And can send it again.
        ApiClient.Response again = staff.post("/api/v1/admin/mail/" + publicId + "/retry", Map.of());
        assertThat(again.status()).as("sending it again: %s", again.body()).isIn(200, 202, 204);
        assertThat(attempts(id)).as("the count starts over").isZero();
        ApiClient.Response afterwards = staff.get("/api/v1/admin/mail");
        assertThat(afterwards.body()).as("it is waiting again, not stuck").doesNotContain(publicId);
    }

    private int attempts(long id) {
        return db.sql("SELECT attempts FROM mail_outbox WHERE id = :id").param("id", id)
                .query(Integer.class).single();
    }

    private String textOf(long id) {
        return db.sql("SELECT body_text FROM mail_outbox WHERE id = :id").param("id", id)
                .query(String.class).single();
    }
}
