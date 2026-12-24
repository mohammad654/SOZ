package nl.sozpublishing.api.common.security;

import nl.sozpublishing.api.common.error.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Optional;

/** The signed-in user, for services that need to know who is asking. */
@Component
public class CurrentUser {

    public Optional<SozPrincipal> find() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof SozPrincipal principal)) {
            return Optional.empty();
        }
        return Optional.of(principal);
    }

    public SozPrincipal require() {
        return find().orElseThrow(ApiException::forbidden);
    }

    public long requireId() {
        return require().id();
    }

    public Long idOrNull() {
        return find().map(SozPrincipal::id).orElse(null);
    }

    public String emailOrNull() {
        return find().map(SozPrincipal::email).orElse(null);
    }
}
