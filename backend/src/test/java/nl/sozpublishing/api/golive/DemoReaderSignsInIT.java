package nl.sozpublishing.api.golive;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The second proof of the go-live run: the demo data is loaded and a reader can sign in through
 * the real chain, CSRF token and session cookie included. The accounts are the ones in
 * {@code DemoDataLoader}.
 */
@ItTest
@DisplayName("A demo reader signs in")
class DemoReaderSignsInIT {

    private static final String READER_EMAIL = "lezer@demo.sozpublishing.nl";
    private static final String READER_PASSWORD = "demo-reader-2026";

    @LocalServerPort
    private int port;

    @Test
    @DisplayName("the right password gives a session, and /auth/me knows who it is")
    void theReaderSignsIn() {
        ApiClient reader = new ApiClient(port).primeCsrf();
        String before = reader.cookie(ApiClient.SESSION_COOKIE);

        ApiClient.Response login = reader.post("/api/v1/auth/login",
                Map.of("email", READER_EMAIL, "password", READER_PASSWORD));

        assertThat(login.status()).as("login answered %s", login.body()).isEqualTo(200);
        assertThat(login.json())
                .containsEntry("signedIn", true)
                .containsEntry("role", "READER");

        String after = reader.cookie(ApiClient.SESSION_COOKIE);
        assertThat(after).as("a session cookie after sign-in").isNotBlank();
        assertThat(after).as("the session id changes at sign-in").isNotEqualTo(before);

        ApiClient.Response me = reader.get("/api/v1/auth/me");
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.json())
                .containsEntry("signedIn", true)
                .containsEntry("email", READER_EMAIL);
    }

    @Test
    @DisplayName("the wrong password gives no session")
    void theWrongPasswordIsRefused() {
        ApiClient visitor = new ApiClient(port).primeCsrf();

        ApiClient.Response login = visitor.post("/api/v1/auth/login",
                Map.of("email", READER_EMAIL, "password", "not-the-password"));

        assertThat(login.isOk()).as("login answered %s", login.body()).isFalse();

        ApiClient.Response me = visitor.get("/api/v1/auth/me");
        assertThat(me.json()).containsEntry("signedIn", false);
    }
}
