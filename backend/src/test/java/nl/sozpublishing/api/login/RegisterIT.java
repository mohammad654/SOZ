package nl.sozpublishing.api.login;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code login} (§5.3), registering. Every case gets an address of its own through
 * X-Forwarded-For, because five forms an hour is the real limit and no test may raise it.
 */
@ItTest
@DisplayName("Registering")
class RegisterIT {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient visitor(String ip) {
        return new ApiClient(port).from(ip).primeCsrf();
    }

    private Map<String, Object> form(String email, String password) {
        Map<String, Object> body = new HashMap<>();
        body.put("email", email);
        body.put("password", password);
        body.put("firstName", "Go");
        body.put("lastName", "Live");
        body.put("role", "READER");
        body.put("language", "en");
        body.put("acceptedTerms", true);
        body.put("website", "");
        return body;
    }

    private int users(String email) {
        return db.sql("SELECT count(*) FROM users WHERE email = :email")
                .param("email", email.toLowerCase())
                .query(Integer.class)
                .single();
    }

    private int mails(String email, String template) {
        return db.sql("""
                        SELECT count(*) FROM mail_outbox
                        WHERE to_address = :email AND template = :template
                        """)
                .param("email", email.toLowerCase())
                .param("template", template)
                .query(Integer.class)
                .single();
    }

    @Test
    @DisplayName("good data makes an account that still has to confirm its address")
    void goodDataRegisters() {
        String email = "register-good@demo.sozpublishing.nl";
        ApiClient.Response answer = visitor("10.90.0.1").post("/api/v1/auth/register",
                form(email, "een-goed-wachtwoord"));

        assertThat(answer.status()).as("answer: %s", answer.body()).isIn(200, 201, 202, 204);
        assertThat(users(email)).isEqualTo(1);
        assertThat(mails(email, "verify-email")).isEqualTo(1);
        Boolean verified = db.sql("SELECT email_verified_at IS NOT NULL FROM users WHERE email = :email")
                .param("email", email)
                .query(Boolean.class)
                .single();
        assertThat(verified).as("a new account is not confirmed yet").isFalse();
        String role = db.sql("SELECT role FROM users WHERE email = :email")
                .param("email", email)
                .query(String.class)
                .single();
        assertThat(role).isEqualTo("READER");
    }

    @Test
    @DisplayName("an address that exists gets the same answer and no second account")
    void anExistingAddressTellsNothing() {
        String taken = "register-taken@demo.sozpublishing.nl";
        ApiClient.Response first = visitor("10.90.0.2").post("/api/v1/auth/register",
                form(taken, "een-goed-wachtwoord"));
        ApiClient.Response again = visitor("10.90.0.3").post("/api/v1/auth/register",
                form(taken, "een-ander-wachtwoord"));

        assertThat(again.status()).as("the same answer as a new address").isEqualTo(first.status());
        assertThat(again.body()).isEqualTo(first.body());
        assertThat(users(taken)).as("no second account").isEqualTo(1);
        assertThat(mails(taken, "register-existing"))
                .as("the owner of the address is told by mail").isEqualTo(1);
    }

    @Test
    @DisplayName("capitals in the address are the same address")
    void capitalsAreTheSameAddress() {
        String lower = "register-capitals@demo.sozpublishing.nl";
        visitor("10.90.0.4").post("/api/v1/auth/register", form(lower, "een-goed-wachtwoord"));
        ApiClient.Response again = visitor("10.90.0.5").post("/api/v1/auth/register",
                form("Register-Capitals@Demo.SozPublishing.NL", "een-goed-wachtwoord"));

        assertThat(again.status()).isIn(200, 201, 202, 204);
        assertThat(users(lower)).as("still one account").isEqualTo(1);
        assertThat(mails(lower, "register-existing")).isEqualTo(1);
    }

    /**
     * The password is counted in bytes, not in letters, because bcrypt reads bytes: 10 is the
     * smallest and 72 the largest. An emoji is four bytes, so nineteen of them are too many while
     * their length in letters, 38, would still look short.
     */
    @ParameterizedTest(name = "{2}")
    @CsvSource({
            "nine-char, false, 'nine bytes is refused'",
            "ten-chars!, true,  'ten bytes is taken'",
            "seventytwo, true,  'seventy-two bytes is taken'",
            "seventythree, false, 'seventy-three bytes is refused'",
            "emoji, false, 'nineteen emoji are more than seventy-two bytes'"
    })
    void passwordLengthIsCountedInBytes(String kind, boolean accepted, String name) {
        String password = switch (kind) {
            case "nine-char" -> "123456789";
            case "ten-chars!" -> "1234567890";
            case "seventytwo" -> "a".repeat(72);
            case "seventythree" -> "a".repeat(73);
            default -> "\uD83D\uDCDA".repeat(19);
        };
        String email = "register-" + kind + "@demo.sozpublishing.nl";
        ApiClient.Response answer = visitor("10.91." + kind.length() + "." + password.length() % 250)
                .post("/api/v1/auth/register", form(email, password));

        if (accepted) {
            assertThat(answer.status()).as("%s: %s", name, answer.body()).isIn(200, 201, 202, 204);
            assertThat(users(email)).isEqualTo(1);
        } else {
            assertThat(answer.status()).as("%s: %s", name, answer.body()).isEqualTo(400);
            assertThat(answer.body()).contains("password");
            assertThat(users(email)).isZero();
        }
    }

    @ParameterizedTest(name = "{1}")
    @CsvSource({
            "sameAsEmail, 'a password equal to the address is refused'",
            "noTerms,     'without the terms there is no account'",
            "asStaff,     'nobody may register as staff'",
            "asOwner,     'nobody may register as owner'",
            "spamTrap,    'the field nobody sees was filled in'"
    })
    void aBadRegistrationIsRefused(String kind, String name) {
        String email = "register-" + kind.toLowerCase() + "@demo.sozpublishing.nl";
        Map<String, Object> body = form(email, "een-goed-wachtwoord");
        switch (kind) {
            case "sameAsEmail" -> body.put("password", email);
            case "noTerms" -> body.put("acceptedTerms", false);
            case "asStaff" -> body.put("role", "STAFF");
            case "asOwner" -> body.put("role", "OWNER");
            default -> body.put("website", "https://spam.example");
        }
        ApiClient.Response answer = visitor("10.92.0." + (kind.hashCode() & 0x7f))
                .post("/api/v1/auth/register", body);

        assertThat(answer.status()).as("%s: %s", name, answer.body()).isEqualTo(400);
        assertThat(users(email)).as("%s: no account", name).isZero();
    }

    /**
     * §5.3 asks this of registering: an address that exists must not answer faster than a new one,
     * or the form itself tells an attacker which addresses are in use. Three tries each, because
     * one try on a loaded machine says nothing.
     */
    @Test
    @DisplayName("an address that exists takes as long as a new one")
    void anExistingAddressIsNotFaster() {
        String taken = "register-timing@demo.sozpublishing.nl";
        visitor("10.93.0.1").post("/api/v1/auth/register", form(taken, "een-goed-wachtwoord"));

        long existing = 0;
        long fresh = 0;
        for (int i = 0; i < 3; i++) {
            existing += millis(() -> visitor("10.93.1." + (System.nanoTime() % 200))
                    .post("/api/v1/auth/register", form(taken, "een-goed-wachtwoord")));
            String other = "register-timing-" + i + "@demo.sozpublishing.nl";
            fresh += millis(() -> visitor("10.93.2." + (System.nanoTime() % 200))
                    .post("/api/v1/auth/register", form(other, "een-goed-wachtwoord")));
        }
        assertThat((double) existing / fresh)
                .as("an address that exists took %d ms and a new one %d ms over three tries",
                        existing, fresh)
                .isGreaterThan(0.5);
    }

    private long millis(Runnable call) {
        long start = System.nanoTime();
        call.run();
        return (System.nanoTime() - start) / 1_000_000;
    }
}
