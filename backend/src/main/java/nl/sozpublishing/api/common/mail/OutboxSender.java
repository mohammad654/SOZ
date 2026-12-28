package nl.sozpublishing.api.common.mail;

import jakarta.mail.internet.MimeMessage;
import nl.sozpublishing.api.common.config.SozProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Sends what is in the outbox, with retries. In development, with mail switched off, nothing is
 * sent at all (§3.5): the log names the recipient and the template, and the text itself stays in
 * the `mail_outbox` table, where a one-time link cannot end up in a log file.
 */
@Component
public class OutboxSender {

    private static final Logger log = LoggerFactory.getLogger(OutboxSender.class);

    private final MailOutbox outbox;
    private final JavaMailSender sender;
    private final SozProperties properties;

    public OutboxSender(MailOutbox outbox, JavaMailSender sender, SozProperties properties) {
        this.outbox = outbox;
        this.sender = sender;
        this.properties = properties;
    }

    @Scheduled(fixedDelay = 20_000L, initialDelay = 15_000L)
    public void sendPending() {
        List<MailMessage> pending = outbox.pending(properties.mail().batchSize(), properties.mail().maxAttempts());
        for (MailMessage message : pending) {
            try {
                boolean reallySent = deliver(message);
                outbox.markSent(message.id());
                if (reallySent) {
                    outbox.clearText(message.id());
                }
            } catch (Exception e) {
                // The row says who it was for; a log file is read by more eyes than the database.
                log.warn("Mail {} (row {} of mail_outbox) failed: {}",
                        message.template(), message.id(), e.getMessage());
                outbox.markFailed(message.id(), e.getMessage());
            }
        }
    }

    /** Answers whether the mail really left the machine, so its words can be blanked. */
    private boolean deliver(MailMessage message) throws Exception {
        if (!properties.mail().enabled()) {
            // The text itself stays in mail_outbox and out of the log: a confirmation or reset mail
            // carries a one-time link, and a link in a log file is a secret in a log file (§3.3).
            log.info("Mail not sent (mail disabled). {} | the whole mail is row {} of mail_outbox",
                    message.template(), message.id());
            return false;
        }
        MimeMessage mime = sender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mime, true, StandardCharsets.UTF_8.name());
        helper.setFrom(properties.mail().from());
        helper.setTo(message.toAddress());
        helper.setSubject(message.subject());
        if (message.bodyHtml() == null || message.bodyHtml().isBlank()) {
            helper.setText(message.bodyText(), false);
        } else {
            helper.setText(message.bodyText(), message.bodyHtml());
        }
        sender.send(mime);
        return true;
    }
}
