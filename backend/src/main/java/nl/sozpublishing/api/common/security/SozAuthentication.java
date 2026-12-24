package nl.sozpublishing.api.common.security;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;

import java.util.Collection;

/** The authentication kept in the session: a principal and its one role, nothing else. */
public class SozAuthentication extends AbstractAuthenticationToken {

    private final SozPrincipal principal;

    public SozAuthentication(SozPrincipal principal, Collection<? extends GrantedAuthority> authorities) {
        super(authorities);
        this.principal = principal;
        setAuthenticated(true);
    }

    @Override
    public Object getCredentials() {
        return null;
    }

    @Override
    public SozPrincipal getPrincipal() {
        return principal;
    }

    @Override
    public String getName() {
        return principal.email();
    }
}
