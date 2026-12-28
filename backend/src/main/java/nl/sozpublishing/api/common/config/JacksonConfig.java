package nl.sozpublishing.api.common.config;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.cfg.DateTimeFeature;

/**
 * Jackson 3 already writes a BigDecimal in full, so money leaves the server as a plain number with
 * two decimals and never in scientific notation; this only keeps the two settings that are not
 * what we want by default.
 */
@Configuration
public class JacksonConfig {

    @Bean
    public JsonMapperBuilderCustomizer sozJacksonCustomizer() {
        return builder -> builder
                // A moment is an ISO string such as 2026-12-24T18:30:00Z, never a count of seconds.
                .disable(DateTimeFeature.WRITE_DATES_AS_TIMESTAMPS)
                // A field the browser sends that the server does not know is ignored, not an error.
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                // A tick box the form leaves out means "not ticked", and a number it leaves out is
                // zero, which the rules on the field then refuse by name. Without this, a missing
                // boolean or int makes the whole body unreadable, and the answer can only say
                // "malformed request" instead of naming the field that is wrong.
                .disable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES);
    }
}
