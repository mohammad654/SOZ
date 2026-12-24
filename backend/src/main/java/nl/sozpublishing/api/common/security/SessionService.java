package nl.sozpublishing.api.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/**
 * Starting and ending sessions. A sign-in always gets a new session id (§11), and a password
 * change or a block ends every session of that account at once, because the session lives on
 * the server and not in a token the browser keeps.
 */
@Service
public class SessionService {

    private final SecurityContextRepository contextRepository = new HttpSessionSecurityContextRepository();
    private final FindByIndexNameSessionRepository<? extends Session> sessions;

    public SessionService(FindByIndexNameSessionRepository<? extends Session> sessions) {
        this.sessions = sessions;
    }

    /** Signs the user in with a fresh session id. */
    public void signIn(SozPrincipal principal, HttpServletRequest request, HttpServletResponse response) {
        request.getSession(true);
        request.changeSessionId();
        Authentication authentication = new SozAuthentication(principal,
                List.of(new SimpleGrantedAuthority("ROLE_" + principal.role())));
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
    }

    public void signOut(HttpServletRequest request) {
        if (request.getSession(false) != null) {
            request.getSession(false).invalidate();
        }
        SecurityContextHolder.clearContext();
    }

    /** Ends every session of one account: used after a password change, a reset or a block. */
    public void endAllSessionsOf(String email) {
        Map<String, ? extends Session> found = sessions
                .findByPrincipalName(email == null ? "" : email.toLowerCase());
        found.keySet().forEach(sessions::deleteById);
    }
}
