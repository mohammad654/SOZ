package nl.sozpublishing.api.common.mail;

import org.springframework.context.MessageSource;
import org.springframework.context.NoSuchMessageException;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Map;

/**
 * The text of a mail, in the reader's own language. Subject and body live in
 * {@code resources/mail/messages_*.properties} with the same keys in every language, so a
 * translator can work in one place. Placeholders are written as {@code {name}}.
 */
@Component
public class MailTexts {

    private final MessageSource messages;

    public MailTexts(MessageSource messages) {
        this.messages = messages;
    }

    public MailContent render(String template, String language, Map<String, String> params) {
        String subject = fill(lookup("mail." + template + ".subject", language), params);
        String body = fill(lookup("mail." + template + ".body", language), params);
        return new MailContent(subject, body);
    }

    public String signature(String language) {
        return lookup("mail.signature", language);
    }

    /** One translated word for inside a mail, such as the name of a phase. */
    public String word(String key, String language) {
        return lookup(key, language);
    }

    private String lookup(String key, String language) {
        Locale locale = Locale.forLanguageTag(language == null || language.isBlank() ? "nl" : language);
        try {
            return messages.getMessage(key, null, locale);
        } catch (NoSuchMessageException e) {
            return messages.getMessage(key, null, Locale.forLanguageTag("nl"));
        }
    }

    private String fill(String text, Map<String, String> params) {
        if (params == null || params.isEmpty()) {
            return text;
        }
        String filled = text;
        for (Map.Entry<String, String> entry : params.entrySet()) {
            filled = filled.replace("{" + entry.getKey() + "}", entry.getValue() == null ? "" : entry.getValue());
        }
        return filled;
    }

    /** A rendered mail: plain text only, so every mail client shows it the same way. */
    public record MailContent(String subject, String body) {
    }
}
