package nl.sozpublishing.api.auth;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.security.Roles;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * The client is super-administrator (R14.2). The first OWNER is made at startup from
 * SOZ_OWNER_EMAIL and SOZ_OWNER_PASSWORD when no owner exists yet. No password is ever in the
 * code, and an existing owner is never changed.
 */
@Component
@Order(10)
public class OwnerBootstrap {

    private static final Logger log = LoggerFactory.getLogger(OwnerBootstrap.class);

    private final SozProperties properties;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AuditService audit;

    public OwnerBootstrap(SozProperties properties, UserRepository users,
                          PasswordEncoder passwordEncoder, AuditService audit) {
        this.properties = properties;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void createFirstOwner() {
        if (!properties.owner().isConfigured()) {
            if (!users.anyOwnerExists()) {
                log.warn("No owner exists and SOZ_OWNER_EMAIL / SOZ_OWNER_PASSWORD are not set. "
                        + "Nobody can reach the admin area until they are.");
            }
            return;
        }
        if (users.anyOwnerExists()) {
            return;
        }
        String email = properties.owner().email().trim().toLowerCase();
        if (users.emailExists(email)) {
            log.warn("SOZ_OWNER_EMAIL already belongs to an account; no owner was created");
            return;
        }
        long id = users.create(email, passwordEncoder.encode(properties.owner().password()),
                Roles.OWNER, properties.site().defaultLanguage(), null, null);
        users.markVerified(id);
        audit.record(id, email, AuditActions.ACCOUNT_CREATED, "user", id, Map.of("role", Roles.OWNER, "source", "bootstrap"));
        log.info("The first owner was created from the environment. Change the password after signing in.");
    }
}
