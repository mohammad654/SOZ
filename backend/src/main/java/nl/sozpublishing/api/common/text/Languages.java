package nl.sozpublishing.api.common.text;

import nl.sozpublishing.api.common.config.SozProperties;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;

/**
 * The languages the site has. The browser has the same list in languages.ts; both read it from
 * /api/v1/public/config so that a fifth language needs one line and one file.
 */
@Component
public class Languages {

    private final List<String> codes;
    private final String fallback;

    public Languages(SozProperties properties) {
        this.codes = List.copyOf(properties.site().languages());
        this.fallback = properties.site().defaultLanguage();
    }

    public List<String> codes() {
        return codes;
    }

    public String fallback() {
        return fallback;
    }

    public boolean supports(String language) {
        return language != null && codes.contains(language);
    }

    /** The language to answer in, from a request value or an Accept-Language header. */
    public String resolve(String asked) {
        if (asked == null || asked.isBlank()) {
            return fallback;
        }
        String normalised = asked.toLowerCase(Locale.ROOT);
        for (String code : codes) {
            if (normalised.equals(code) || normalised.startsWith(code + "-") || normalised.startsWith(code + "_")) {
                return code;
            }
        }
        for (String part : normalised.split(",")) {
            String tag = part.split(";")[0].trim();
            for (String code : codes) {
                if (tag.equals(code) || tag.startsWith(code + "-")) {
                    return code;
                }
            }
        }
        return fallback;
    }

    /** Right-to-left is decided by the browser from languages.ts; the API only says which are. */
    public String directionOf(String language) {
        return "ar".equals(language) ? "rtl" : "ltr";
    }
}
