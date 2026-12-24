package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import org.springframework.stereotype.Component;

import java.util.Map;

/** The mails that belong with a phase change and with a decision about a manuscript (§10). */
@Component
public class AdminPublishingMails {

    private final MailOutbox outbox;
    private final MailTexts texts;
    private final SozProperties properties;

    public AdminPublishingMails(MailOutbox outbox, MailTexts texts, SozProperties properties) {
        this.outbox = outbox;
        this.texts = texts;
        this.properties = properties;
    }

    /** Every phase change is told to the writer, in the writer's own language. */
    public void phaseChanged(String toAddress, String language, String projectTitle,
                             String phase, String note) {
        send(toAddress, "project-phase", language, Map.of(
                "title", projectTitle,
                "phase", texts.word("phase." + phase, language),
                "note", note == null || note.isBlank() ? "" : note,
                "url", properties.site().baseUrlWithoutSlash() + "/" + language + "/writer/projects"));
    }

    public void manuscriptAccepted(String toAddress, String language, String name,
                                   String title, String note) {
        send(toAddress, "manuscript-accepted", language, Map.of(
                "name", name, "title", title, "note", note == null ? "" : note));
    }

    public void manuscriptDeclined(String toAddress, String language, String name,
                                   String title, String note) {
        send(toAddress, "manuscript-declined", language, Map.of(
                "name", name, "title", title, "note", note == null ? "" : note));
    }

    private void send(String toAddress, String template, String language, Map<String, String> params) {
        MailTexts.MailContent content = texts.render(template, language, params);
        outbox.queue(toAddress, content.subject(), content.body(), null, language, template);
    }
}
