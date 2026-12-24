package nl.sozpublishing.api.common.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Puts the CSRF cookie in the answer.
 *
 * Spring Security only looks the token up when something asks for it, and a cookie repository
 * writes the cookie at that moment. Reading a page asks for nothing, so without this filter the
 * browser receives its first XSRF-TOKEN only when a changing request has already been refused -
 * which means the first sign-in, registration, contact message or newsletter sign-up of every
 * visit fails with 403. Touching the token here writes the cookie on every answer instead.
 */
public class CsrfCookieFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (token != null) {
            token.getToken();
        }
        chain.doFilter(request, response);
    }
}
