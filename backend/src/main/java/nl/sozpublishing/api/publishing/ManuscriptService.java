package nl.sozpublishing.api.publishing;

import jakarta.servlet.http.HttpServletRequest;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.common.storage.ContentTypes;
import nl.sozpublishing.api.common.storage.FileStorage;
import nl.sozpublishing.api.common.storage.FileVisibility;
import nl.sozpublishing.api.common.storage.StoredFile;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

/**
 * A writer sends a manuscript (R4.4). The file is private: nobody can read it through an
 * address, and only staff reach it from the admin.
 */
@Service
public class ManuscriptService {

    private final JdbcClient db;
    private final FileStorage storage;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    private final MailOutbox outbox;
    private final MailTexts mailTexts;
    private final SozProperties properties;
    private final Languages languages;

    public ManuscriptService(JdbcClient db, FileStorage storage, RateLimiter rateLimiter,
                             ClientAddress clientAddress, MailOutbox outbox, MailTexts mailTexts,
                             SozProperties properties, Languages languages) {
        this.db = db;
        this.storage = storage;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
        this.outbox = outbox;
        this.mailTexts = mailTexts;
        this.properties = properties;
        this.languages = languages;
    }

    @Transactional
    public void receive(ManuscriptForm form, MultipartFile file, HttpServletRequest http) {
        rateLimiter.check(RateLimits.MANUSCRIPT, clientAddress.of(http),
                RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        if (form.website() != null && !form.website().isBlank()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Invalid request");
        }
        if (!form.consent()) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "consent", "required");
        }
        String language = languages.resolve(form.language());
        StoredFile stored = storage.save(file, ContentTypes.MANUSCRIPTS, FileVisibility.PRIVATE, null);

        long id = db.sql("""
                        INSERT INTO manuscripts (name, email, phone, language, title, genre, summary,
                                                 file_id, status)
                        VALUES (:name, :email, :phone, :language, :title, :genre, :summary, :file, 'RECEIVED')
                        RETURNING id
                        """)
                .param("name", form.name().strip())
                .param("email", form.email().strip().toLowerCase())
                .param("phone", form.phone())
                .param("language", form.bookLanguage() == null ? language : form.bookLanguage())
                .param("title", form.title().strip())
                .param("genre", form.genre())
                .param("summary", form.summary())
                .param("file", stored.id())
                .query(Long.class)
                .single();

        MailTexts.MailContent confirmation = mailTexts.render("manuscript-received", language,
                Map.of("name", form.name().strip(), "title", form.title().strip()));
        outbox.queue(form.email(), confirmation.subject(), confirmation.body(), null,
                language, "manuscript-received");

        MailTexts.MailContent notice = mailTexts.render("manuscript-notice", "nl",
                Map.of("id", String.valueOf(id),
                        "name", form.name().strip(),
                        "email", form.email().strip(),
                        "title", form.title().strip(),
                        "language", form.bookLanguage() == null ? language : form.bookLanguage()));
        outbox.queue(properties.mail().to(), notice.subject(), notice.body(), null, "nl", "manuscript-notice");
    }
}
