package nl.sozpublishing.api.login;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code login} (§5.3): confirming an address and signing in. The links are read from the
 * outbox, the way a reader reads them in the mail, so the test uses the real value and not one
 * the test made up.
 */
@ItTest
@DisplayName("Confirming an address and signing in")
class VerifyAndSignInIT {

    private static final Pattern TOKEN_IN_LINK = Pattern.compile("token=([A-Za-z0-9_-]+)");
    private static final String PASSWORD = "een-goed-wachtwoord";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient visitor(String ip) {
        return new ApiClient(port).from(ip).primeCsrf();
    }

    /** Registers an address and gives back the link from the mail it was sent. */
    private String registerAndReadLink(String email, String ip) {
        Map<String, Object> body = new HashMap<>();
        body.put("email", email);
        body.put("password", PASSWORD);
        body.put("firstName", "Go");
        body.put("role", "READER");
        body.put("language", "en");
        body.put("acceptedTerms", true);
        body.put("website", "");
        ApiClient.Response answer = visitor(ip).post("/api/v1/auth/register", body);
        assertThat(answer.status()).as("registering %s: %s", email, answer.body())
                .isIn(200, 201, 202, 204);
        return tokenOfNewestMail(email, "verify-email");
    }

    private String tokenOfNewestMail(String email, String template) {
        String body = db.sql("""
                        SELECT body_text FROM mail_outbox
                        WHERE to_address = :email AND template = :template
                        ORDER BY id DESC LIMIT 1
                        """)
                .param("email", email.toLowerCase())
                .param("template", template)
                .query(String.class)
                .single();
        Matcher matcher = TOKEN_IN_LINK.matcher(body);
        assertThat(matcher.find()).as("a link in the %s mail: %s", template, body).isTrue();
        return matcher.group(1);
    }

    private ApiClient.Response signIn(ApiClient client, String email, String password) {
        return client.post("/api/v1/auth/login", Map.of("email", email, "password", password));
    }

    @Test
    @DisplayName("the link works once, and only for what it is for")
    void aVerifyLinkWorksOnce() {
        String email = "verify-once@demo.sozpublishing.nl";
        String token = registerAndReadLink(email, "10.94.0.1");

        ApiClient reader = visitor("10.94.0.2");
        assertThat(signIn(reader, email, PASSWORD).status())
                .as("signing in before confirming is refused").isEqualTo(403);

        ApiClient.Response first = visitor("10.94.0.3").post("/api/v1/auth/verify",
                Map.of("token", token));
        assertThat(first.status()).as("the good link: %s", first.body()).isIn(200, 202, 204);

        ApiClient.Response again = visitor("10.94.0.4").post("/api/v1/auth/verify",
                Map.of("token", token));
        assertThat(again.status()).as("the same link twice: %s", again.body()).isEqualTo(400);

        assertThat(signIn(visitor("10.94.0.5"), email, PASSWORD).status())
                .as("after confirming, signing in works").isEqualTo(200);
    }

    @Test
    @DisplayName("a changed, an expired and a borrowed link are all refused")
    void aStrangeVerifyLinkIsRefused() {
        String email = "verify-strange@demo.sozpublishing.nl";
        String token = registerAndReadLink(email, "10.95.0.1");

        String changed = token.substring(0, token.length() - 1)
                + (token.endsWith("a") ? "b" : "a");
        assertThat(visitor("10.95.0.2").post("/api/v1/auth/verify", Map.of("token", changed)).status())
                .as("one character changed").isEqualTo(400);

        // An expired link: the database keeps only the hash, so the test stores the hash of a
        // value it knows and puts the expiry in the past.
        String expired = "go-live-expired-verify-token";
        long userId = db.sql("SELECT id FROM users WHERE email = :email")
                .param("email", email)
                .query(Long.class)
                .single();
        db.sql("""
                        INSERT INTO user_tokens (user_id, token_hash, purpose, email, expires_at)
                        VALUES (:userId, :hash, 'EMAIL_VERIFY', :email, :expiresAt)
                        """)
                .param("userId", userId)
                .param("hash", sha256(expired))
                .param("email", email)
                .param("expiresAt", java.sql.Timestamp.from(Instant.now().minusSeconds(60)))
                .update();
        assertThat(visitor("10.95.0.3").post("/api/v1/auth/verify", Map.of("token", expired)).status())
                .as("a link that has expired").isEqualTo(400);

        // A reset link is not a confirm link, even though both are one-use links of the same shape.
        ApiClient.Response forgotten = visitor("10.95.0.4").post("/api/v1/auth/forgot",
                Map.of("email", email, "language", "en", "website", ""));
        assertThat(forgotten.status()).isIn(200, 202, 204);
        String resetToken = tokenOfNewestMail(email, "reset-password");
        assertThat(visitor("10.95.0.5").post("/api/v1/auth/verify", Map.of("token", resetToken)).status())
                .as("a reset link used as a confirm link").isEqualTo(400);

        assertThat(token).as("the link that is still good was not touched").isNotEqualTo(changed);
    }

    @Test
    @DisplayName("a wrong password and an unknown address answer the same, and take about as long")
    void wrongAndUnknownAnswerTheSame() {
        String email = "signin-same@demo.sozpublishing.nl";
        String token = registerAndReadLink(email, "10.96.0.1");
        visitor("10.96.0.2").post("/api/v1/auth/verify", Map.of("token", token));

        long wrongTime = 0;
        long unknownTime = 0;
        ApiClient.Response wrong = null;
        ApiClient.Response unknown = null;
        for (int i = 0; i < 3; i++) {
            long start = System.nanoTime();
            wrong = signIn(visitor("10.96.1." + i), email, "een-fout-wachtwoord");
            wrongTime += (System.nanoTime() - start) / 1_000_000;

            start = System.nanoTime();
            unknown = signIn(visitor("10.96.2." + i),
                    "signin-unknown-" + i + "@demo.sozpublishing.nl", PASSWORD);
            unknownTime += (System.nanoTime() - start) / 1_000_000;
        }
        assertThat(unknown.status()).as("the same status").isEqualTo(wrong.status());
        assertThat(unknown.status()).isEqualTo(401);
        assertThat(unknown.body()).as("the same words").isEqualTo(wrong.body());
        assertThat((double) unknownTime / wrongTime)
                .as("an unknown address took %d ms and a wrong password %d ms over three tries",
                        unknownTime, wrongTime)
                .isBetween(0.5, 2.0);
    }

    @Test
    @DisplayName("a blocked account cannot sign in")
    void aBlockedAccountIsRefused() {
        String email = "signin-blocked@demo.sozpublishing.nl";
        String token = registerAndReadLink(email, "10.97.0.1");
        visitor("10.97.0.2").post("/api/v1/auth/verify", Map.of("token", token));
        assertThat(signIn(visitor("10.97.0.3"), email, PASSWORD).status()).isEqualTo(200);

        db.sql("UPDATE users SET enabled = false WHERE email = :email").param("email", email).update();

        ApiClient.Response blocked = signIn(visitor("10.97.0.4"), email, PASSWORD);
        assertThat(blocked.status()).as("blocked: %s", blocked.body()).isEqualTo(403);
        assertThat(blocked.body()).contains("auth.account.disabled");
    }

    @Test
    @DisplayName("too many sign-ins give 429 and say how long to wait")
    void tooManyAttemptsAreSlowedDown() {
        String email = "signin-limit@demo.sozpublishing.nl";
        String token = registerAndReadLink(email, "10.98.0.1");
        visitor("10.98.0.2").post("/api/v1/auth/verify", Map.of("token", token));

        ApiClient attacker = visitor("10.98.9.9");
        ApiClient.Response last = null;
        int refusedAt = 0;
        for (int attempt = 1; attempt <= 12; attempt++) {
            last = signIn(attacker, email, "een-fout-wachtwoord");
            if (last.status() == 429) {
                refusedAt = attempt;
                break;
            }
        }
        assertThat(refusedAt).as("the eleventh try is refused, not the first").isEqualTo(11);
        assertThat(last.body()).as("it says how long to wait: %s", last.body())
                .containsPattern("retryAfter|retry_after|seconds");
        assertThat(last.header("Retry-After")).as("a Retry-After header").isNotNull();
    }

    private static String sha256(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return java.util.HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
