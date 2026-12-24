package nl.sozpublishing.api.content;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * The contact form (R4.7). The message is stored for the admin and sent on by mail, and the
 * sender gets a confirmation in their own language.
 */
@Service
public class ContactService {

    private final JdbcClient db;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    private final MailOutbox outbox;
    private final MailTexts mailTexts;
    private final SozProperties properties;
    private final Languages languages;

    public ContactService(JdbcClient db, RateLimiter rateLimiter, ClientAddress clientAddress,
                          MailOutbox outbox, MailTexts mailTexts, SozProperties properties,
                          Languages languages) {
        this.db = db;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
        this.outbox = outbox;
        this.mailTexts = mailTexts;
        this.properties = properties;
        this.languages = languages;
    }

    @Transactional
    public void receive(Request request, HttpServletRequest http) {
        rateLimiter.check(RateLimits.CONTACT, clientAddress.of(http),
                RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        if (request.website() != null && !request.website().isBlank()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Invalid request");
        }
        String language = languages.resolve(request.language());
        String kind = "BUSINESS".equals(request.kind()) ? "BUSINESS" : "CONTACT";

        long id = db.sql("""
                        INSERT INTO contact_messages (name, email, phone, subject, message, kind, locale)
                        VALUES (:name, :email, :phone, :subject, :message, :kind, :locale)
                        RETURNING id
                        """)
                .param("name", request.name().strip())
                .param("email", request.email().strip().toLowerCase())
                .param("phone", request.phone())
                .param("subject", request.subject())
                .param("message", request.message().strip())
                .param("kind", kind)
                .param("locale", language)
                .query(Long.class)
                .single();

        MailTexts.MailContent confirmation = mailTexts.render("contact-received", language,
                Map.of("name", request.name().strip()));
        outbox.queue(request.email(), confirmation.subject(), confirmation.body(), null,
                language, "contact-received");

        // The message itself goes to Soz, in Dutch, with the sender's own words below it.
        MailTexts.MailContent notice = mailTexts.render("contact-notice", "nl",
                Map.of("id", String.valueOf(id),
                        "name", request.name().strip(),
                        "email", request.email().strip(),
                        "phone", request.phone() == null ? "-" : request.phone(),
                        "subject", request.subject() == null ? "-" : request.subject(),
                        "message", request.message().strip()));
        outbox.queue(properties.mail().to(), notice.subject(), notice.body(), null, "nl", "contact-notice");
    }

    /** What the contact form may send. */
    public record Request(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 40) String phone,
            @Size(max = 160) String subject,
            @NotBlank @Size(max = 4000) String message,
            @Size(max = 20) String kind,
            @Size(max = 5) String language,
            @Size(max = 0, message = "invalid") String website) {
    }
}
