package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A text in several languages, as it travels between an admin screen and the database. Only the
 * languages the site knows are kept, and an empty tab is left out instead of being stored as "".
 */
@Component
public class AdminTexts {

    private final Languages languages;

    public AdminTexts(Languages languages) {
        this.languages = languages;
    }

    public List<String> codes() {
        return languages.codes();
    }

    public LocalizedText clean(Map<String, String> values) {
        if (values == null || values.isEmpty()) {
            return LocalizedText.empty();
        }
        Map<String, String> kept = new LinkedHashMap<>();
        for (String code : languages.codes()) {
            String value = values.get(code);
            if (value != null && !value.isBlank()) {
                kept.put(code, value.strip());
            }
        }
        return new LocalizedText(kept);
    }

    /** A text that visitors must be able to read needs at least one language. */
    public LocalizedText required(Map<String, String> values, String field) {
        LocalizedText text = clean(values);
        if (text.isEmpty()) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, field, "required");
        }
        return text;
    }
}
