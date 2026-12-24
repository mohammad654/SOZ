package nl.sozpublishing.api.writer;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import org.springframework.stereotype.Component;

import java.util.Map;

/** The mail that belongs with a writer's answer in AUTHOR_APPROVAL. */
@Component
public class WriterMails {

    private final MailOutbox outbox;
    private final MailTexts texts;
    private final SozProperties properties;

    public WriterMails(MailOutbox outbox, MailTexts texts, SozProperties properties) {
        this.outbox = outbox;
        this.texts = texts;
        this.properties = properties;
    }

    /** A note to the writer, so the answer is on paper for them too. */
    public void decisionSaved(String toAddress, String language, String projectTitle, boolean approved) {
        send(toAddress, approved ? "project-approved" : "project-changes", language, Map.of(
                "title", projectTitle));
    }

    /** And a note to Soz, because printing waits for this answer. */
    public void decisionNotice(String authorName, String projectTitle, boolean approved, String comment) {
        send(properties.mail().to(), approved ? "project-approved-notice" : "project-changes-notice",
                properties.site().defaultLanguage(), Map.of(
                        "author", authorName,
                        "title", projectTitle,
                        "comment", comment == null || comment.isBlank() ? "-" : comment));
    }

    private void send(String toAddress, String template, String language, Map<String, String> params) {
        MailTexts.MailContent content = texts.render(template, language, params);
        outbox.queue(toAddress, content.subject(), content.body(), null, language, template);
    }
}
