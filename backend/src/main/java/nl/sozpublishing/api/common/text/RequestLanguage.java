package nl.sozpublishing.api.common.text;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

/**
 * The language of a request: the {@code lang} parameter the frontend always sends, or else the
 * Accept-Language header, or else Dutch.
 */
@Component
public class RequestLanguage {

    private final Languages languages;

    public RequestLanguage(Languages languages) {
        this.languages = languages;
    }

    public String of(String asked, HttpServletRequest request) {
        if (languages.supports(asked)) {
            return asked;
        }
        return languages.resolve(request == null ? null : request.getHeader("Accept-Language"));
    }
}
