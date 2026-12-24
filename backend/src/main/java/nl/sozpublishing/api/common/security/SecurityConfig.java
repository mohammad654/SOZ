package nl.sozpublishing.api.common.security;

import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import nl.sozpublishing.api.common.error.ErrorCodes;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.cors.CorsConfigurationSource;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Closed by default: the chain ends in {@code denyAll()}, so an API path nobody listed is
 * refused instead of being open by accident. Admin and finance also carry {@code @PreAuthorize}
 * on the class, so a route that is reached in another way is still refused.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final ObjectMapper mapper;

    public SecurityConfig(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    /** bcrypt with cost 12 (§11). */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, CorsConfigurationSource cors) throws Exception {
        CookieCsrfTokenRepository csrfRepository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfRepository.setCookieCustomizer(cookie -> cookie.sameSite("Lax").path("/"));

        http
                .cors(c -> c.configurationSource(cors))
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfRepository)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        // Mollie signs nothing and keeps no cookie, so the webhook cannot send a
                        // CSRF token. It is safe because its content is never trusted: the status
                        // is always fetched from Mollie afterwards (§10).
                        .ignoringRequestMatchers(PathPatternRequestMatcher.pathPattern("/api/v1/webhooks/**")))
                // Writes the cookie on every answer; without it the first changing request of a
                // visit is always refused, because the token would not exist yet.
                .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                        .sessionFixation(fixation -> fixation.changeSessionId()))
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())
                .logout(logout -> logout.disable())
                .anonymous(Customizer.withDefaults())
                .headers(headers -> headers
                        .frameOptions(frame -> frame.deny())
                        .contentTypeOptions(Customizer.withDefaults())
                        .referrerPolicy(referrer -> referrer
                                .policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000))
                        .permissionsPolicyHeader(permissions -> permissions
                                .policy("camera=(), microphone=(), geolocation=(), payment=()"))
                        .contentSecurityPolicy(csp -> csp
                                .policyDirectives("default-src 'none'; frame-ancestors 'none'; base-uri 'none'")))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, ex) ->
                                writeProblem(response, HttpStatus.UNAUTHORIZED, ErrorCodes.NOT_AUTHENTICATED,
                                        "Sign in first", request.getRequestURI()))
                        .accessDeniedHandler((request, response, ex) ->
                                writeProblem(response, HttpStatus.FORBIDDEN, ErrorCodes.FORBIDDEN,
                                        "Forbidden", request.getRequestURI())))
                .authorizeHttpRequests(authorize -> authorize
                        // Open to everyone: the public site, the shop and the payment webhook.
                        .requestMatchers("/api/v1/public/**").permitAll()
                        .requestMatchers("/api/v1/webhooks/**").permitAll()
                        .requestMatchers("/api/v1/auth/me").permitAll()
                        .requestMatchers("/api/v1/auth/register", "/api/v1/auth/verify",
                                "/api/v1/auth/login", "/api/v1/auth/forgot", "/api/v1/auth/reset").permitAll()
                        .requestMatchers("/api/v1/auth/logout").authenticated()
                        .requestMatchers("/sitemap.xml", "/robots.txt", "/actuator/health").permitAll()
                        // Signed in, own data only. The services add the ownership to the query.
                        .requestMatchers("/api/v1/account/**").authenticated()
                        .requestMatchers("/api/v1/writer/**").hasRole("WRITER")
                        .requestMatchers("/api/v1/admin/**").hasAnyRole("STAFF", "OWNER")
                        .requestMatchers("/api/v1/owner/**").hasRole("OWNER")
                        // Anything else, known or unknown, is refused.
                        .anyRequest().denyAll());

        return http.build();
    }

    private void writeProblem(HttpServletResponse response, HttpStatus status, String code,
                              String detail, String path) throws java.io.IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        Map<String, Object> problem = new LinkedHashMap<>();
        problem.put("type", "https://sozpublishing.nl/problems/" + code);
        problem.put("title", status.getReasonPhrase());
        problem.put("status", status.value());
        problem.put("detail", detail);
        problem.put("instance", path);
        problem.put("code", code);
        response.getWriter().write(mapper.writeValueAsString(problem));
    }
}
