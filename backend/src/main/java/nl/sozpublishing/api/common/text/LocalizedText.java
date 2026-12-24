package nl.sozpublishing.api.common.text;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A text in several languages, stored as jsonb such as {@code {"nl": "…", "ku": "…"}}. A new
 * language needs no migration. When a translation is missing the order is: asked language →
 * English → Dutch → the first available.
 */
public record LocalizedText(Map<String, String> values) {

    private static final List<String> FALLBACK = List.of("en", "nl");

    public LocalizedText {
        values = values == null ? Map.of() : Map.copyOf(values);
    }

    public static LocalizedText empty() {
        return new LocalizedText(Map.of());
    }

    public static LocalizedText of(String nl, String ku, String ar, String en) {
        Map<String, String> map = new LinkedHashMap<>();
        put(map, "nl", nl);
        put(map, "ku", ku);
        put(map, "ar", ar);
        put(map, "en", en);
        return new LocalizedText(map);
    }

    private static void put(Map<String, String> map, String language, String value) {
        if (value != null && !value.isBlank()) {
            map.put(language, value);
        }
    }

    /** The text in the asked language, or the best fallback. Never null. */
    public String in(String language) {
        String asked = values.get(language);
        if (isPresent(asked)) {
            return asked;
        }
        for (String fallback : FALLBACK) {
            String value = values.get(fallback);
            if (isPresent(value)) {
                return value;
            }
        }
        return values.values().stream().filter(LocalizedText::isPresent).findFirst().orElse("");
    }

    /** The language the text is really shown in, so the browser can set lang and dir. */
    public String languageUsedFor(String language) {
        if (isPresent(values.get(language))) {
            return language;
        }
        for (String fallback : FALLBACK) {
            if (isPresent(values.get(fallback))) {
                return fallback;
            }
        }
        return values.entrySet().stream()
                .filter(entry -> isPresent(entry.getValue()))
                .map(Map.Entry::getKey)
                .findFirst()
                .orElse(language);
    }

    public boolean has(String language) {
        return isPresent(values.get(language));
    }

    public boolean isEmpty() {
        return values.values().stream().noneMatch(LocalizedText::isPresent);
    }

    /** Which of the wanted languages have no text yet, so admin can show what is missing. */
    public List<String> missing(List<String> wanted) {
        return wanted.stream().filter(language -> !has(language)).toList();
    }

    private static boolean isPresent(String value) {
        return value != null && !value.isBlank();
    }
}
