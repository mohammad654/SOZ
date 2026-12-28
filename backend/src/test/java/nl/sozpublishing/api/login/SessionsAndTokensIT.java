package nl.sozpublishing.api.login;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code login} (§5.3): signing out, forgetting a password, changing it, and what the
 * cookies, the session and the one-use links are made of.
 */
@ItTest
@DisplayName("Sessions, cookies and one-use links")
class SessionsAndTokensIT {

    private static final Pattern TOKEN_IN_LINK = Pattern.compile("token=([A-Za-z0-9_-]+)");
    private static final String PASSWORD = "een-goed-wachtwoord";
    private static final String NEW_PASSWORD = "een-nieuw-wachtwoord";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient visitor(String ip) {
        return new ApiClient(port).from(ip).primeCsrf();
    }

    /** A confirmed account, ready to sign in with. */
    private void account(String email, String ip) {
        Map<String, Object> body = new HashMap<>();
        body.put("email", email);
        body.put("password", PASSWORD);
        body.put("firstName", "Go");
        body.put("role", "READER");
        body.put("language", "en");
        body.put("acceptedTerms", true);
        body.put("website", "");
        assertThat(visitor(ip).post("/api/v1/auth/register", body).status()).isIn(200, 201, 202, 204);
        String token = tokenOfNewestMail(email, "verify-email");
        assertThat(visitor(ip).post("/api/v1/auth/verify", Map.of("token", token)).status())
                .isIn(200, 202, 204);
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
    @DisplayName("the session id changes at sign-in and the cookie is HttpOnly and SameSite")
    void theSessionIdChangesAndTheCookieIsSafe() {
        String email = "session-change@demo.sozpublishing.nl";
        account(email, "10.80.0.1");

        ApiClient reader = visitor("10.80.0.2");
        reader.get("/api/v1/public/books?page=0&size=1");
        String before = reader.cookie(ApiClient.SESSION_COOKIE);

        ApiClient.Response login = signIn(reader, email, PASSWORD);
        assertThat(login.status()).isEqualTo(200);
        String after = reader.cookie(ApiClient.SESSION_COOKIE);

        assertThat(after).as("a session cookie after signing in").isNotNull();
        assertThat(after).as("the id is not the one from before").isNotEqualTo(before);

        List<String> cookieLines = login.headerValues("Set-Cookie").stream()
                .filter(line -> line.startsWith(ApiClient.SESSION_COOKIE + "="))
                .toList();
        assertThat(cookieLines).as("the answer sets the session cookie").isNotEmpty();
        String line = cookieLines.getFirst();
        assertThat(line).as("HttpOnly: %s", line).containsIgnoringCase("HttpOnly");
        assertThat(line).as("SameSite: %s", line).containsIgnoringCase("SameSite=Lax");
    }

    @Test
    @DisplayName("the production profile sends the cookie over https only")
    void theProductionCookieIsSecure() throws java.io.IOException {
        String prod = new String(java.util.Objects.requireNonNull(getClass().getClassLoader()
                        .getResourceAsStream("application-prod.yml"), "application-prod.yml")
                .readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        assertThat(prod.replace(" ", "")).as("secure: true in application-prod.yml")
                .contains("secure:true");
    }

    @Test
    @DisplayName("after signing out the old cookie is dead on the server")
    void theOldCookieIsDeadAfterSigningOut() {
        String email = "session-logout@demo.sozpublishing.nl";
        account(email, "10.81.0.1");

        ApiClient reader = visitor("10.81.0.2");
        assertThat(signIn(reader, email, PASSWORD).status()).isEqualTo(200);
        String session = reader.cookie(ApiClient.SESSION_COOKIE);
        assertThat(reader.get("/api/v1/account/overview").status()).isEqualTo(200);

        assertThat(reader.post("/api/v1/auth/logout", null).status()).isIn(200, 204);

        ApiClient back = visitor("10.81.0.3").withSession(session);
        assertThat(back.get("/api/v1/account/overview").status())
                .as("the old cookie opens nothing private any more").isEqualTo(401);
        assertThat(back.get("/api/v1/auth/me").body())
                .as("and the browser is a stranger again").contains("\"signedIn\":false");
    }

    @Test
    @DisplayName("a forgotten password: the same answer, one link, and every session closed")
    void forgottenPasswordClosesEverySession() {
        String email = "session-forgot@demo.sozpublishing.nl";
        account(email, "10.82.0.1");

        ApiClient phone = visitor("10.82.0.2");
        ApiClient laptop = visitor("10.82.0.3");
        assertThat(signIn(phone, email, PASSWORD).status()).isEqualTo(200);
        assertThat(signIn(laptop, email, PASSWORD).status()).isEqualTo(200);

        ApiClient.Response known = visitor("10.82.0.4").post("/api/v1/auth/forgot",
                Map.of("email", email, "language", "en", "website", ""));
        ApiClient.Response unknown = visitor("10.82.0.5").post("/api/v1/auth/forgot",
                Map.of("email", "session-nobody@demo.sozpublishing.nl", "language", "en",
                        "website", ""));
        assertThat(unknown.status()).as("the same answer for an address we do not know")
                .isEqualTo(known.status());
        assertThat(unknown.body()).isEqualTo(known.body());

        String firstLink = tokenOfNewestMail(email, "reset-password");
        Integer minutes = db.sql("""
                        SELECT round(extract(epoch from (expires_at - now())) / 60)::int
                        FROM user_tokens WHERE purpose = 'PASSWORD_RESET' AND used_at IS NULL
                          AND user_id = (SELECT id FROM users WHERE email = :email)
                        """)
                .param("email", email)
                .query(Integer.class)
                .single();
        assertThat(minutes).as("the link ends after an hour").isBetween(55, 60);

        // A second request kills the first link.
        assertThat(visitor("10.82.0.6").post("/api/v1/auth/forgot",
                Map.of("email", email, "language", "en", "website", "")).status())
                .isEqualTo(known.status());
        String secondLink = tokenOfNewestMail(email, "reset-password");
        assertThat(secondLink).isNotEqualTo(firstLink);
        assertThat(visitor("10.82.0.7").post("/api/v1/auth/reset",
                Map.of("token", firstLink, "password", NEW_PASSWORD)).status())
                .as("the first link no longer works").isEqualTo(400);

        ApiClient.Response reset = visitor("10.82.0.8").post("/api/v1/auth/reset",
                Map.of("token", secondLink, "password", NEW_PASSWORD));
        assertThat(reset.status()).as("the newest link works: %s", reset.body()).isIn(200, 202, 204);

        assertThat(phone.get("/api/v1/account/overview").status())
                .as("the session on the phone is closed").isEqualTo(401);
        assertThat(laptop.get("/api/v1/account/overview").status())
                .as("and the one on the laptop too").isEqualTo(401);
        assertThat(signIn(visitor("10.82.1.1"), email, PASSWORD).status())
                .as("the old password is gone").isEqualTo(401);
        assertThat(signIn(visitor("10.82.1.2"), email, NEW_PASSWORD).status())
                .as("the new one works").isEqualTo(200);
        assertThat(visitor("10.82.1.3").post("/api/v1/auth/reset",
                Map.of("token", secondLink, "password", "nog-een-wachtwoord")).status())
                .as("a reset link works once").isEqualTo(400);
    }

    @Test
    @DisplayName("changing a password needs the old one and signs out the other devices")
    void changingAPasswordSignsOutTheOtherDevices() {
        String email = "session-change-password@demo.sozpublishing.nl";
        account(email, "10.83.0.1");

        ApiClient phone = visitor("10.83.0.2");
        ApiClient laptop = visitor("10.83.0.3");
        assertThat(signIn(phone, email, PASSWORD).status()).isEqualTo(200);
        assertThat(signIn(laptop, email, PASSWORD).status()).isEqualTo(200);

        ApiClient.Response wrong = phone.post("/api/v1/account/password",
                Map.of("currentPassword", "een-fout-wachtwoord", "newPassword", NEW_PASSWORD));
        assertThat(wrong.status()).as("the wrong current password: %s", wrong.body())
                .isIn(400, 401, 422);

        ApiClient.Response changed = phone.post("/api/v1/account/password",
                Map.of("currentPassword", PASSWORD, "newPassword", NEW_PASSWORD));
        assertThat(changed.status()).as("changing it: %s", changed.body()).isIn(200, 202, 204);

        assertThat(laptop.get("/api/v1/account/overview").status())
                .as("the other device is signed out").isEqualTo(401);
        assertThat(signIn(visitor("10.83.1.1"), email, NEW_PASSWORD).status()).isEqualTo(200);
    }

    @Test
    @DisplayName("a missing or a changed CSRF token is refused")
    void aChangedCsrfTokenIsRefused() {
        String email = "session-csrf@demo.sozpublishing.nl";
        account(email, "10.84.0.1");

        ApiClient reader = visitor("10.84.0.2");
        assertThat(signIn(reader, email, PASSWORD).status()).isEqualTo(200);

        ApiClient.Response none = reader.withoutCsrf()
                .put("/api/v1/account/profile", Map.of("firstName", "Zonder", "lastName", "Token"));
        assertThat(none.status()).as("no token at all: %s", none.body()).isEqualTo(403);

        ApiClient.Response wrong = reader.withCsrf("not-the-token")
                .put("/api/v1/account/profile", Map.of("firstName", "Fout", "lastName", "Token"));
        assertThat(wrong.status()).as("a token of its own making: %s", wrong.body()).isEqualTo(403);

        ApiClient.Response right = reader.withOwnCsrf()
                .put("/api/v1/account/profile", Map.of("firstName", "Goed", "lastName", "Token"));
        assertThat(right.status()).as("the real token: %s", right.body()).isIn(200, 202, 204);
    }

    @Test
    @DisplayName("a block and a new role reach a signed-in person at once")
    void aBlockReachesASignedInPersonAtOnce() {
        String email = "session-blocked-live@demo.sozpublishing.nl";
        account(email, "10.86.0.1");

        ApiClient reader = visitor("10.86.0.2");
        assertThat(signIn(reader, email, PASSWORD).status()).isEqualTo(200);
        assertThat(reader.get("/api/v1/account/overview").status()).isEqualTo(200);

        ApiClient owner = visitor("10.86.0.3");
        assertThat(signIn(owner, "eigenaar@demo.sozpublishing.nl", "demo-owner-2026").status())
                .isEqualTo(200);
        String publicId = db.sql("SELECT public_id FROM users WHERE email = :email")
                .param("email", email)
                .query(String.class)
                .single();

        ApiClient.Response blocked = owner.post("/api/v1/owner/users/" + publicId + "/enabled",
                Map.of("enabled", false));
        assertThat(blocked.status()).as("blocking: %s", blocked.body()).isIn(200, 202, 204);
        assertThat(reader.get("/api/v1/account/overview").status())
                .as("the reader is stopped without signing out").isEqualTo(401);

        ApiClient.Response unblocked = owner.post("/api/v1/owner/users/" + publicId + "/enabled",
                Map.of("enabled", true));
        assertThat(unblocked.status()).isIn(200, 202, 204);
        ApiClient again = visitor("10.86.0.4");
        assertThat(signIn(again, email, PASSWORD).status()).isEqualTo(200);

        ApiClient.Response newRole = owner.post("/api/v1/owner/users/" + publicId + "/role",
                Map.of("role", "WRITER"));
        assertThat(newRole.status()).as("a new role: %s", newRole.body()).isIn(200, 202, 204);
        assertThat(again.get("/api/v1/account/overview").status())
                .as("the old session does not keep the old role").isEqualTo(401);
    }

    @Test
    @DisplayName("a private answer is never kept by the browser")
    void aPrivateAnswerIsNotCached() {
        String email = "session-cache@demo.sozpublishing.nl";
        account(email, "10.87.0.1");
        ApiClient reader = visitor("10.87.0.2");
        assertThat(signIn(reader, email, PASSWORD).status()).isEqualTo(200);

        ApiClient.Response overview = reader.get("/api/v1/account/overview");
        assertThat(overview.status()).isEqualTo(200);
        String cacheControl = overview.header("Cache-Control");
        assertThat(cacheControl).as("Cache-Control on a private answer").isNotNull();
        assertThat(cacheControl.toLowerCase())
                .as("so the back button shows nothing private: %s", cacheControl)
                .containsAnyOf("no-store", "no-cache");
    }

    @Test
    @DisplayName("a one-use link is stored only as a hash, and nothing secret is in the log")
    void linksAreStoredAsAHashOnly() {
        String email = "session-hash@demo.sozpublishing.nl";
        account(email, "10.85.0.1");
        assertThat(visitor("10.85.0.2").post("/api/v1/auth/forgot",
                Map.of("email", email, "language", "en", "website", "")).status()).isIn(200, 202, 204);
        String link = tokenOfNewestMail(email, "reset-password");

        Integer holdsTheValue = db.sql("""
                        SELECT count(*) FROM user_tokens
                        WHERE token_hash = :raw OR token_hash LIKE :like
                        """)
                .param("raw", link)
                .param("like", "%" + link + "%")
                .query(Integer.class)
                .single();
        assertThat(holdsTheValue).as("the value of the link is nowhere in the table").isZero();

        List<String> hashes = db.sql("SELECT token_hash FROM user_tokens")
                .query(String.class)
                .list();
        assertThat(hashes).as("every row holds a sha-256 and nothing else").isNotEmpty();
        assertThat(hashes).allMatch(hash -> hash.matches("[0-9a-f]{64}"));

        Integer inTheLog = db.sql("""
                        SELECT count(*) FROM audit_log
                        WHERE detail::text LIKE :link OR detail::text LIKE :password
                        """)
                .param("link", "%" + link + "%")
                .param("password", "%" + PASSWORD + "%")
                .query(Integer.class)
                .single();
        assertThat(inTheLog).as("no link and no password in the audit log").isZero();
    }
}
