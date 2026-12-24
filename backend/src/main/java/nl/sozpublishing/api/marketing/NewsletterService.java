package nl.sozpublishing.api.marketing;

import jakarta.servlet.http.HttpServletRequest;
import nl.sozpublishing.api.auth.TokenService;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Map;
import java.util.Optional;

/**
 * The newsletter (R8.1): signing up needs a confirmed address, so nobody can put somebody else on
 * the list. Leaving needs one click from any mail. What the reader agreed to is stored with the
 * date and the text version (R9.2).
 */
@Service
public class NewsletterService {

    /**
     * Which words the reader agreed to, in the same form as the account's mail choices use. The
     * version changes when the sentence in the footer changes.
     */
    static final String CONSENT_TEXT = "newsletter-consent-2026-12";

    private static final Duration CONFIRM_VALID_FOR = Duration.ofDays(7);
    private static final Duration UNSUBSCRIBE_VALID_FOR = Duration.ofDays(365);

    private final NewsletterRepository subscribers;
    private final TokenService tokens;
    private final MailOutbox outbox;
    private final MailTexts mailTexts;
    private final SozProperties properties;
    private final Languages languages;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;

    public NewsletterService(NewsletterRepository subscribers, TokenService tokens, MailOutbox outbox,
                             MailTexts mailTexts, SozProperties properties, Languages languages,
                             RateLimiter rateLimiter, ClientAddress clientAddress) {
        this.subscribers = subscribers;
        this.tokens = tokens;
        this.outbox = outbox;
        this.mailTexts = mailTexts;
        this.properties = properties;
        this.languages = languages;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
    }

    /**
     * Writes the sign-up and sends the confirmation mail. The answer is the same whatever the
     * address already was, so the form never tells a stranger who is on the list.
     */
    @Transactional
    public void subscribe(MarketingRequests.SubscribeForm form, HttpServletRequest http) {
        rateLimiter.check(RateLimits.NEWSLETTER, clientAddress.of(http),
                RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        if (form.website() != null && !form.website().isBlank()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Invalid request");
        }
        if (!Boolean.TRUE.equals(form.consent())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "consent", "required");
        }
        String email = form.email().strip().toLowerCase();
        String language = languages.resolve(form.language());
        Optional<NewsletterRepository.Row> before = subscribers.byEmail(email);

        subscribers.save(email, trimmed(form.name()), language,
                wanted(form.wantsBooks(), true), wanted(form.wantsEvents(), true),
                wanted(form.wantsOffers(), false), CONSENT_TEXT);

        boolean alreadyOnTheList = before.map(row -> row.confirmed() && !row.unsubscribed()).orElse(false);
        if (alreadyOnTheList) {
            return;
        }
        String token = tokens.create(null, email, TokenService.NEWSLETTER_CONFIRM, CONFIRM_VALID_FOR);
        MailTexts.MailContent mail = mailTexts.render("newsletter-confirm", language,
                Map.of("url", link(language, "confirm", token)));
        outbox.queue(email, mail.subject(), mail.body(), null, language, "newsletter-confirm");
    }

    /** The link from the confirmation mail. It works once. */
    @Transactional
    public MarketingDtos.Subscription confirm(String token) {
        String email = emailOf(tokens.useOnce(token, TokenService.NEWSLETTER_CONFIRM));
        subscribers.confirm(email);
        return state(email);
    }

    /** The link at the bottom of every campaign. Leaving always works in one click. */
    @Transactional
    public MarketingDtos.Subscription unsubscribe(String token) {
        String email = emailOf(tokens.useOnce(token, TokenService.NEWSLETTER_UNSUBSCRIBE));
        subscribers.unsubscribe(email);
        MarketingDtos.Subscription state = state(email);
        MailTexts.MailContent mail = mailTexts.render("newsletter-goodbye", state.language(), Map.of());
        outbox.queue(email, mail.subject(), mail.body(), null, state.language(), "newsletter-goodbye");
        return state;
    }

    /** A link that lets one reader leave, made fresh for every campaign that is sent. */
    String unsubscribeLink(String email, String language) {
        String token = tokens.create(null, email, TokenService.NEWSLETTER_UNSUBSCRIBE, UNSUBSCRIBE_VALID_FOR);
        return link(language, "unsubscribe", token);
    }

    private MarketingDtos.Subscription state(String email) {
        NewsletterRepository.Row row = subscribers.byEmail(email).orElseThrow(ApiException::notFound);
        return new MarketingDtos.Subscription(row.email(), languages.resolve(row.locale()),
                row.confirmed(), row.unsubscribed(),
                row.wantsBooks(), row.wantsEvents(), row.wantsOffers());
    }

    private String emailOf(TokenService.TokenRow row) {
        if (row.email() == null || row.email().isBlank()) {
            throw ApiException.badRequest(ErrorCodes.TOKEN_INVALID, "Invalid link");
        }
        return row.email();
    }

    private String link(String language, String what, String token) {
        return properties.site().baseUrlWithoutSlash() + "/" + language + "/newsletter/" + what
                + "?token=" + token;
    }

    private boolean wanted(Boolean value, boolean fallback) {
        return value == null ? fallback : value;
    }

    private String trimmed(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
