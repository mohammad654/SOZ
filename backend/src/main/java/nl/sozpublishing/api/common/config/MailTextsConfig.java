package nl.sozpublishing.api.common.config;

import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.support.ResourceBundleMessageSource;

/**
 * The texts of the mails, in four languages, from {@code resources/mail/messages_*.properties}.
 *
 * The bean is made here rather than left to {@code spring.messages.basename}: without it the
 * application context hands out an empty fallback source, and then every mail the application
 * sends - confirm your address, reset your password, your order - fails on a missing key.
 */
@Configuration
public class MailTextsConfig {

    @Bean
    public MessageSource messageSource() {
        ResourceBundleMessageSource source = new ResourceBundleMessageSource();
        source.setBasename("mail/messages");
        source.setDefaultEncoding("UTF-8");
        // Dutch is the fallback (§13), never the language of the machine the server runs on.
        source.setFallbackToSystemLocale(false);
        return source;
    }
}
