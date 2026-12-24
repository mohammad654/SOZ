package nl.sozpublishing.api.common.db;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Reading and writing jsonb columns. JdbcClient gets a String and the SQL casts it with
 * {@code ::jsonb}; that keeps the queries plain and readable.
 */
@Component
public class Json {

    private static final TypeReference<Map<String, String>> STRING_MAP = new TypeReference<>() {
    };
    private static final TypeReference<Map<String, Object>> OBJECT_MAP = new TypeReference<>() {
    };

    private final ObjectMapper mapper;

    public Json(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public String write(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return mapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("Could not write JSON", e);
        }
    }

    public String writeText(LocalizedText text) {
        return write(text == null ? Map.of() : text.values());
    }

    public LocalizedText readText(String json) {
        if (json == null || json.isBlank()) {
            return LocalizedText.empty();
        }
        try {
            return new LocalizedText(mapper.readValue(json, STRING_MAP));
        } catch (Exception e) {
            throw new IllegalStateException("Could not read a localized text", e);
        }
    }

    public Map<String, Object> readMap(String json) {
        if (json == null || json.isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            return mapper.readValue(json, OBJECT_MAP);
        } catch (Exception e) {
            throw new IllegalStateException("Could not read a JSON object", e);
        }
    }
}
