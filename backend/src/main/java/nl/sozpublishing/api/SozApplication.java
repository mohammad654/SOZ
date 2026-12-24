package nl.sozpublishing.api;

import nl.sozpublishing.api.common.config.SozProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

/** The Soz Publishing API: public site, shop, portals, admin and finance. */
@SpringBootApplication
@EnableConfigurationProperties(SozProperties.class)
@EnableScheduling
public class SozApplication {

    public static void main(String[] args) {
        SpringApplication.run(SozApplication.class, args);
    }
}
