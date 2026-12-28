package nl.sozpublishing.api.security;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code security} (§5.5): the headers on every answer, what an error says, and what is open
 * under {@code /actuator}. The API answers JSON only, so its own content policy is the strictest
 * one there is: nothing may be loaded from it at all.
 */
@ItTest
@DisplayName("Headers, errors and the actuator")
class HeadersAndErrorsIT {

    @LocalServerPort
    private int port;

    private ApiClient visitor() {
        return new ApiClient(port).from("10.84.0.1").primeCsrf();
    }

    private String header(ApiClient.Response answer, String name) {
        List<String> values = answer.headerValues(name);
        return values.isEmpty() ? null : values.get(0);
    }

    @Test
    @DisplayName("every answer carries the headers of §11")
    void theHeadersAreThere() {
        ApiClient.Response books = visitor().get("/api/v1/public/books?size=1");
        assertThat(books.status()).isEqualTo(200);

        assertThat(header(books, "X-Frame-Options")).as("no framing").isEqualTo("DENY");
        assertThat(header(books, "X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(header(books, "Referrer-Policy")).isEqualTo("strict-origin-when-cross-origin");
        assertThat(header(books, "Permissions-Policy"))
                .as("no camera, microphone, place or payment")
                .isEqualTo("camera=(), microphone=(), geolocation=(), payment=()");
        assertThat(header(books, "Content-Security-Policy"))
                .as("the API loads nothing and is framed by nobody")
                .isEqualTo("default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
        assertThat(header(books, "Content-Type")).contains("application/json");
    }

    @Test
    @DisplayName("and a browser on https is told to stay there")
    void hstsIsSentOnHttps() {
        ApiClient.Response overHttps = new ApiClient(port).from("10.84.0.2")
                .header("X-Forwarded-Proto", "https")
                .header("X-Forwarded-Port", "443")
                .get("/api/v1/public/books?size=1");
        assertThat(overHttps.status()).isEqualTo(200);
        assertThat(header(overHttps, "Strict-Transport-Security"))
                .as("a year, subdomains included")
                .isEqualTo("max-age=31536000 ; includeSubDomains");

        // Over plain http the header would be a promise the browser cannot keep, so it is left out.
        assertThat(header(visitor().get("/api/v1/public/books?size=1"), "Strict-Transport-Security"))
                .as("not on http").isNull();
    }

    @Test
    @DisplayName("another site is not allowed to read the API")
    void corsIsOnlyForTheSozAddress() {
        ApiClient.Response strange = new ApiClient(port).from("10.84.0.3")
                .header("Origin", "https://evil.example.com")
                .get("/api/v1/public/books?size=1");
        assertThat(header(strange, "Access-Control-Allow-Origin"))
                .as("a strange site gets no permission").isNull();

        ApiClient.Response ours = new ApiClient(port).from("10.84.0.4")
                .header("Origin", "http://localhost:4300")
                .get("/api/v1/public/books?size=1");
        assertThat(header(ours, "Access-Control-Allow-Origin"))
                .as("the site itself does").isEqualTo("http://localhost:4300");
        assertThat(header(ours, "Access-Control-Allow-Credentials")).isEqualTo("true");
        assertThat(header(ours, "Access-Control-Allow-Origin"))
                .as("never a wildcard with credentials").isNotEqualTo("*");
    }

    @Test
    @DisplayName("an error says what is wrong and nothing about the inside")
    void anErrorTellsNothingOfTheInside() {
        List<ApiClient.Response> errors = List.of(
                visitor().get("/api/v1/public/books/does-not-exist-at-all"),
                visitor().post("/api/v1/public/contact", Map.of("name", "")),
                visitor().get("/api/v1/public/books?sort=nonsense"),
                visitor().delete("/api/v1/public/books"),
                visitor().get("/api/v1/account/overview"));
        for (ApiClient.Response error : errors) {
            assertThat(error.status()).as("a refusal, not a fault").isBetween(400, 499);
            assertThat(error.body())
                    .as("no class name, no stack, no sql in %s", error.body())
                    .doesNotContain("nl.sozpublishing.api", "Exception", "at java.base/",
                            "org.postgresql", "SELECT ", "jakarta.");
            assertThat(error.body()).as("but a code the frontend can show").contains("\"code\"");
        }
    }

    @Test
    @DisplayName("the test payment page cannot exist in production")
    void theTestPaymentPageIsClosedInProduction() {
        org.springframework.context.annotation.Profile profile =
                nl.sozpublishing.api.shop.TestPaymentController.class
                        .getAnnotation(org.springframework.context.annotation.Profile.class);
        assertThat(profile).as("the local payment page says which profiles it belongs to")
                .isNotNull();
        assertThat(profile.value()).as("and production is not one of them")
                .containsExactly("!prod");
    }

    @Test
    @DisplayName("only health is open under /actuator")
    void onlyHealthIsOpen() {
        assertThat(visitor().get("/actuator/health").status()).as("health").isEqualTo(200);
        for (String closed : List.of("/actuator", "/actuator/env", "/actuator/info",
                "/actuator/beans", "/actuator/metrics", "/actuator/configprops",
                "/actuator/heapdump", "/actuator/loggers", "/actuator/mappings")) {
            ApiClient.Response answer = visitor().get(closed);
            assertThat(answer.status()).as("%s is closed", closed).isNotEqualTo(200);
            assertThat(answer.body()).as("%s says nothing", closed)
                    .doesNotContain("java.version", "password", "SOZ_DB");
        }
    }
}
