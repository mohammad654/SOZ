package nl.sozpublishing.api.common.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * Timestamps are stored in UTC. Dates shown to a person, and the limits of a month or a year in
 * the finance reports, use Europe/Amsterdam.
 */
@Configuration
public class TimeConfig {

    public static final ZoneId DUTCH_ZONE = ZoneId.of("Europe/Amsterdam");

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }
}
