package nl.sozpublishing.api;

import nl.sozpublishing.api.common.config.SozProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * The Soz Publishing API: public site, shop, portals, admin and finance.
 *
 * Sign-in is done by {@code AuthService} against the users table, so Spring Security's own
 * fallback account is switched off: without this the application makes a user named "user" with a
 * password printed in the log at every start, which nothing here ever needs.
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableConfigurationProperties(SozProperties.class)
@EnableScheduling
public class SozApplication {

    public static void main(String[] args) {
        SpringApplication.run(SozApplication.class, args);
    }
}
