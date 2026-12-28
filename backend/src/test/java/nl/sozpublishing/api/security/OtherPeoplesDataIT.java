package nl.sozpublishing.api.security;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code security} (§5.5): one reader with the records of another. Ownership belongs in the
 * query (`WHERE … AND user_id = :me`), so somebody else's record is not found, however well its id
 * is formed, and however guessable it looks: an order is named by its number, which anybody can
 * work out from the one before it.
 *
 * <p>A writer with another writer's project, document and royalties is proved by
 * {@code StrangeIdsAreRefusedIT.someoneElsesRecordIsNotFound}, which walks every {@code /writer/**}
 * address with a real project of another author. Here a second writer is made who has no work of
 * their own, to see that an empty portal is empty and not somebody else's.
 */
@ItTest
@DisplayName("One person with another person's records")
class OtherPeoplesDataIT {

    private static final Pattern TOKEN = Pattern.compile("token=([A-Za-z0-9_-]+)");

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

    /** A reader of their own, confirmed the way a visitor confirms: by the link in the mail. */
    private ApiClient newReader(String ip, String email) {
        ApiClient client = new ApiClient(port).from(ip).primeCsrf();
        Map<String, Object> form = new HashMap<>(Map.of(
                "email", email, "password", "een-goed-wachtwoord", "firstName", "Nosy",
                "role", "READER", "language", "en", "acceptedTerms", true, "website", ""));
        assertThat(client.post("/api/v1/auth/register", form).status()).isIn(200, 201, 202, 204);
        String body = db.sql("""
                        SELECT body_text FROM mail_outbox WHERE to_address = :email
                          AND template = 'verify-email' ORDER BY id DESC LIMIT 1
                        """)
                .param("email", email)
                .query(String.class)
                .single();
        Matcher matcher = TOKEN.matcher(body);
        assertThat(matcher.find()).as("a confirmation link").isTrue();
        assertThat(client.post("/api/v1/auth/verify", Map.of("token", matcher.group(1))).status())
                .isIn(200, 202, 204);
        ApiClient.Response login = client.post("/api/v1/auth/login",
                Map.of("email", email, "password", "een-goed-wachtwoord"));
        assertThat(login.status()).as("the new reader signs in: %s", login.body()).isEqualTo(200);
        return client;
    }

    @Test
    @DisplayName("sees none of them, not even by a number anybody can guess")
    void aReaderCannotReachTheRecordsOfAnotherReader() {
        ApiClient mine = signIn("10.81.0.1", "lezer@demo.sozpublishing.nl", "demo-reader-2026");
        ApiClient nosy = newReader("10.81.0.2", "nosy-reader@demo.sozpublishing.nl");

        String orderNumber = db.sql("SELECT number FROM orders WHERE email = :email ORDER BY id LIMIT 1")
                .param("email", "lezer@demo.sozpublishing.nl")
                .query(String.class)
                .single();
        UUID review = db.sql("""
                        SELECT r.public_id FROM reviews r
                        JOIN users u ON u.id = r.user_id
                        WHERE u.email = :email ORDER BY r.id LIMIT 1
                        """)
                .param("email", "lezer@demo.sozpublishing.nl")
                .query(UUID.class)
                .single();
        UUID favourite = db.sql("""
                        SELECT b.public_id FROM favourites f
                        JOIN books b ON b.id = f.book_id
                        JOIN users u ON u.id = f.user_id
                        WHERE u.email = :email ORDER BY f.book_id LIMIT 1
                        """)
                .param("email", "lezer@demo.sozpublishing.nl")
                .query(UUID.class)
                .single();

        assertThat(mine.get("/api/v1/account/orders/" + orderNumber).status())
                .as("my own order").isEqualTo(200);
        ApiClient.Response theirOrder = nosy.get("/api/v1/account/orders/" + orderNumber);
        assertThat(theirOrder.status()).as("somebody else's order is not found").isEqualTo(404);
        assertThat(theirOrder.body()).as("and nothing of it is told")
                .doesNotContain("lezer@demo.sozpublishing.nl");

        assertThat(nosy.delete("/api/v1/account/reviews/" + review).status())
                .as("somebody else's review cannot be removed").isEqualTo(404);
        assertThat(countOf("SELECT count(*) FROM reviews WHERE public_id = CAST(:id AS uuid)",
                review.toString())).as("the review is still there").isOne();

        assertThat(nosy.delete("/api/v1/account/favourites/" + favourite).status())
                .as("removing a favourite only ever touches one's own list").isIn(200, 204, 404);
        assertThat(countOf("""
                        SELECT count(*) FROM favourites f JOIN books b ON b.id = f.book_id
                        JOIN users u ON u.id = f.user_id
                        WHERE b.public_id = CAST(:id AS uuid) AND u.email = 'lezer@demo.sozpublishing.nl'
                        """, favourite.toString())).as("the other reader keeps the favourite").isOne();

        ApiClient.Response export = nosy.get("/api/v1/account/export");
        assertThat(export.status()).isEqualTo(200);
        assertThat(export.body()).as("an export holds only the person who asked for it")
                .contains("nosy-reader@demo.sozpublishing.nl")
                .doesNotContain("lezer@demo.sozpublishing.nl", orderNumber);
    }

    @Test
    @DisplayName("and a writer with no work of their own sees an empty portal, not somebody else's")
    void aNewWriterSeesNothingOfAnotherWriter() {
        ApiClient nosy = newReader("10.81.0.3", "nosy-writer@demo.sozpublishing.nl");
        UUID userId = db.sql("SELECT public_id FROM users WHERE email = :email")
                .param("email", "nosy-writer@demo.sozpublishing.nl")
                .query(UUID.class)
                .single();

        ApiClient owner = signIn("10.81.0.4", "eigenaar@demo.sozpublishing.nl", "demo-owner-2026");
        ApiClient.Response madeWriter = owner.post("/api/v1/owner/users/" + userId + "/role",
                Map.of("role", "WRITER"));
        assertThat(madeWriter.status()).as("the owner hands out the role: %s", madeWriter.body())
                .isIn(200, 202, 204);

        // A new role ends every open session of that account, so the old cookie is dead at once.
        assertThat(nosy.get("/api/v1/writer/overview").status())
                .as("the session from before the role change is over").isEqualTo(401);
        nosy = signIn("10.81.0.3", "nosy-writer@demo.sozpublishing.nl", "een-goed-wachtwoord");
        assertThat(nosy.get("/api/v1/writer/overview").status())
                .as("after signing in again the new writer is let in").isEqualTo(200);
        assertThat(nosy.get("/api/v1/writer/projects").body())
                .as("but there is no work in the portal").isIn("[]", "[ ]");
        assertThat(nosy.get("/api/v1/writer/royalties").body())
                .as("and no money of somebody else").doesNotContain("\"total\":\"1");

        UUID someoneElses = db.sql("SELECT public_id FROM projects ORDER BY id LIMIT 1")
                .query(UUID.class)
                .single();
        assertThat(nosy.get("/api/v1/writer/projects/" + someoneElses).status())
                .as("another writer's project is not found").isEqualTo(404);
        assertThat(nosy.get("/api/v1/writer/documents?projectId=" + someoneElses).status())
                .as("and neither are its documents").isEqualTo(404);
    }

    private int countOf(String sql, String id) {
        return db.sql(sql).param("id", id).query(Integer.class).single();
    }
}
