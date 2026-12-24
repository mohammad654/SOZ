package nl.sozpublishing.api.marketing;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Map;

/** What a visitor or an admin may send about the newsletter and the campaigns (R8.1). */
public final class MarketingRequests {

    private MarketingRequests() {
    }

    /**
     * The sign-up form in the footer. {@code website} is a field nobody sees; when it is filled the
     * request came from a robot. Consent is checked in the service, so the reader sees it on the
     * field itself.
     */
    public record SubscribeForm(
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 120) String name,
            @Size(max = 5) String language,
            Boolean wantsBooks,
            Boolean wantsEvents,
            Boolean wantsOffers,
            Boolean consent,
            @Size(max = 0, message = "invalid") String website) {
    }

    /** A one-use link from a mail. */
    public record TokenForm(@NotBlank @Size(max = 200) String token) {
    }

    /** A campaign is written in every language the site has, for one interest. */
    public record CampaignForm(
            Map<String, String> subject,
            Map<String, String> body,
            @NotBlank @Size(max = 20) String interest) {
    }
}
