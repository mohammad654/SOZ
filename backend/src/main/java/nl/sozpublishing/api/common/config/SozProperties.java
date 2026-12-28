package nl.sozpublishing.api.common.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import java.math.BigDecimal;
import java.util.List;

/**
 * Every setting of the application, in one validated place. The prod profile adds further
 * requirements in {@link ProductionStartupCheck}; no secret has a default here.
 */
@Validated
@ConfigurationProperties(prefix = "soz")
public record SozProperties(
        @Valid Site site,
        @Valid Owner owner,
        @Valid Storage storage,
        @Valid Mail mail,
        @Valid Payments payments,
        @Valid Shop shop,
        @Valid Analytics analytics,
        @DefaultValue @Valid Retention retention,
        @DefaultValue("false") boolean demoData,
        /** Where the 60 demo books and their 180 images are read from (demo data only). */
        @DefaultValue("../soz-demo-books") @NotBlank String demoBooksDir) {

    /** The public address of the site and who may talk to the API from a browser. */
    public record Site(
            @NotBlank String baseUrl,
            @DefaultValue("nl") @NotBlank String defaultLanguage,
            @DefaultValue({"nl", "ku", "ar", "en"}) @NotEmpty List<String> languages,
            @DefaultValue("http://localhost:4200") @NotEmpty List<String> corsOrigins) {

        public String baseUrlWithoutSlash() {
            return baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        }
    }

    /** The first OWNER, created at startup when no owner exists yet (R14.2). */
    public record Owner(@DefaultValue("") String email, @DefaultValue("") String password) {

        public boolean isConfigured() {
            return !email.isBlank() && !password.isBlank();
        }
    }

    /** Uploads live outside the web folder, with a random name. */
    public record Storage(
            @DefaultValue("./var/storage") @NotBlank String dir,
            @DefaultValue("20971520") @Min(1024) long maxBytes) {
    }

    /** Mail goes through the outbox table, never straight from a request. */
    public record Mail(
            @DefaultValue("info@sozpublishing.nl") @Email String from,
            @DefaultValue("info@sozpublishing.nl") @Email String to,
            @DefaultValue("true") boolean enabled,
            @DefaultValue("5") @Min(1) int maxAttempts,
            @DefaultValue("50") @Min(1) int batchSize) {
    }

    /** Mollie behind an interface, with a local test gateway (D-15). */
    public record Payments(
            @DefaultValue("test") @NotBlank String provider,
            @DefaultValue("") String mollieApiKey,
            @DefaultValue("") String webhookUrl,
            @DefaultValue({"ideal", "wero", "creditcard", "paypal"}) List<String> methods,
            @DefaultValue("https://api.mollie.com/v2") @NotBlank String mollieBaseUrl,
            @DefaultValue("EUR") @NotBlank String currency) {

        public boolean isTestGateway() {
            return "test".equalsIgnoreCase(provider);
        }
    }

    /** Quote, shipping and payment timing (§10). */
    public record Shop(
            @DefaultValue("14") @Min(1) int quoteValidDays,
            @DefaultValue("60") @Min(5) int paymentTimeoutMinutes,
            BigDecimal freeShippingFrom,
            @DefaultValue("NL") @NotBlank String defaultCountry) {
    }

    /** Analytics never loads before consent (D-16). */
    public record Analytics(@DefaultValue("") String gaId) {

        public boolean isConfigured() {
            return !gaId.isBlank();
        }
    }

    /**
     * How long personal data stays before the nightly job removes it (§13). The periods are the
     * same ones the privacy statement names; change them together with that text.
     */
    public record Retention(
            @DefaultValue("7") @Min(1) int tokenDays,
            @DefaultValue("180") @Min(30) int unpaidOrderDays,
            @DefaultValue("365") @Min(30) int declinedManuscriptDays,
            @DefaultValue("90") @Min(7) int sentMailDays,
            @DefaultValue("730") @Min(30) int handledMessageDays,
            @DefaultValue("730") @Min(30) int auditDays) {
    }
}
