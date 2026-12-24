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
 * Sends what is in the outbox, with retries. In development, with mail switched off, the message
 * is written to the log instead, so nothing ever reaches a real address (§3.5).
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
                deliver(message);
                outbox.markSent(message.id());
            } catch (Exception e) {
                log.warn("Mail {} to {} failed: {}", message.template(), message.toAddress(), e.getMessage());
                outbox.markFailed(message.id(), e.getMessage());
            }
        }
    }

    private void deliver(MailMessage message) throws Exception {
        if (!properties.mail().enabled()) {
            log.info("Mail not sent (mail disabled). To: {} | Subject: {}\n{}",
                    message.toAddress(), message.subject(), message.bodyText());
            return;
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
    }
}
