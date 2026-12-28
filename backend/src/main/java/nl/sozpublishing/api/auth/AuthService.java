package nl.sozpublishing.api.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.Roles;
import nl.sozpublishing.api.common.security.SessionService;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Register, confirm, sign in, sign out, forget and reset. Everything a stranger can reach is
 * rate limited, and no answer says whether an email address exists.
 */
@Service
public class AuthService {

    /** A hash of a value nobody knows, so a sign-in with an unknown email takes the same time. */
    private static final String DUMMY_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEe.6xJOXNWUXgQl5oXZ.f1qYt1jVgG1oBu";
    private static final Duration VERIFY_VALID = Duration.ofDays(7);
    private static final Duration RESET_VALID = Duration.ofMinutes(60);

    private final UserRepository users;
    private final TokenService tokens;
    private final PasswordEncoder passwordEncoder;
    private final SessionService sessions;
    private final CurrentUser currentUser;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    private final MailOutbox outbox;
    private final MailTexts mailTexts;
    private final AuditService audit;
    private final SozProperties properties;
    private final Languages languages;
    private final JdbcClient db;
    private final ApplicationEventPublisher events;

    public AuthService(UserRepository users, TokenService tokens, PasswordEncoder passwordEncoder,
                       SessionService sessions, CurrentUser currentUser, RateLimiter rateLimiter,
                       ClientAddress clientAddress, MailOutbox outbox, MailTexts mailTexts,
                       AuditService audit, SozProperties properties, Languages languages, JdbcClient db,
                       ApplicationEventPublisher events) {
        this.users = users;
        this.tokens = tokens;
        this.passwordEncoder = passwordEncoder;
        this.sessions = sessions;
        this.currentUser = currentUser;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
        this.outbox = outbox;
        this.mailTexts = mailTexts;
        this.audit = audit;
        this.properties = properties;
        this.languages = languages;
        this.db = db;
        this.events = events;
    }

    // ---------------------------------------------------------------- who am I

    public MeResponse me() {
        Optional<SozPrincipal> principal = currentUser.find();
        if (principal.isEmpty()) {
            return MeResponse.anonymous();
        }
        Optional<User> user = users.findById(principal.get().id());
        if (user.isEmpty() || !user.get().enabled()) {
            return MeResponse.anonymous();
        }
        User found = user.get();
        Boolean hasAuthor = db.sql("SELECT EXISTS (SELECT 1 FROM authors WHERE user_id = :id)")
                .param("id", found.id())
                .query(Boolean.class)
                .single();
        return new MeResponse(true, found.publicId(), found.email(), found.role(), found.locale(),
                found.firstName(), found.lastName(), found.isVerified(), Boolean.TRUE.equals(hasAuthor));
    }

    // ---------------------------------------------------------------- register

    @Transactional
    public void register(AuthRequests.Register request, HttpServletRequest http) {
        String ip = clientAddress.of(http);
        rateLimiter.check(RateLimits.REGISTER, ip, RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        checkSpamTrap(request.website(), request.formOpenedAt());

        if (!request.acceptedTerms()) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "acceptedTerms", "required");
        }
        String role = request.role() == null || request.role().isBlank() ? Roles.READER : request.role();
        if (!Roles.canRegisterAs(role)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "role", "invalid");
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        checkPassword(request.password(), email);
        String language = languages.resolve(request.language());
        // Hashing before asking whether the address exists: bcrypt is by far the slowest step, so
        // doing it only for a new address would let the answer time say that an address is taken.
        String passwordHash = passwordEncoder.encode(request.password());

        if (users.emailExists(email)) {
            // The answer must not say that the address is taken; the owner of the address is told
            // by mail that someone tried to register with it.
            Map<String, String> params = Map.of("url", siteUrl(language, "/account/forgot"));
            MailTexts.MailContent mail = mailTexts.render("register-existing", language, params);
            outbox.queue(email, mail.subject(), mail.body(), null, language, "register-existing");
            return;
        }

        long userId = users.create(email, passwordHash, role, language,
                trimmed(request.firstName()), trimmed(request.lastName()));
        String token = tokens.create(userId, email, TokenService.EMAIL_VERIFY, VERIFY_VALID);
        MailTexts.MailContent mail = mailTexts.render("verify-email", language,
                Map.of("name", trimmed(request.firstName()) == null ? email : trimmed(request.firstName()),
                        "url", siteUrl(language, "/account/verify?token=" + token)));
        outbox.queue(email, mail.subject(), mail.body(), null, language, "verify-email");
        audit.record(userId, email, AuditActions.ACCOUNT_CREATED, "user", userId, Map.of("role", role));
    }

    @Transactional
    public void verify(String rawToken) {
        TokenService.TokenRow row = tokens.useOnce(rawToken, TokenService.EMAIL_VERIFY);
        if (row.userId() == null) {
            throw ApiException.badRequest(ErrorCodes.TOKEN_INVALID, "Invalid link");
        }
        users.markVerified(row.userId());
        users.findById(row.userId()).ifPresent(user ->
                events.publishEvent(new EmailVerifiedEvent(user.id(), user.email())));
    }

    // ---------------------------------------------------------------- sign in and out

    @Transactional
    public MeResponse login(AuthRequests.Login request, HttpServletRequest http, HttpServletResponse response) {
        String ip = clientAddress.of(http);
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        rateLimiter.check(RateLimits.LOGIN_IP, ip, RateLimits.LOGIN_LIMIT, RateLimits.LOGIN_WINDOW);
        rateLimiter.check(RateLimits.LOGIN_ACCOUNT, email, RateLimits.LOGIN_LIMIT, RateLimits.LOGIN_WINDOW);

        Optional<User> found = users.findByEmail(email);
        // Always hash something, so an unknown address takes as long as a known one.
        boolean matches = passwordEncoder.matches(request.password(),
                found.map(User::passwordHash).orElse(DUMMY_HASH));

        if (found.isEmpty() || !matches) {
            audit.record(null, email, AuditActions.SIGN_IN_FAILED, "user", null, Map.of("reason", "credentials"));
            throw new ApiException(org.springframework.http.HttpStatus.UNAUTHORIZED,
                    ErrorCodes.CREDENTIALS_INVALID, "Sign-in failed", null, null);
        }
        User user = found.get();
        if (!user.enabled()) {
            audit.record(user.id(), email, AuditActions.SIGN_IN_FAILED, "user", user.id(), Map.of("reason", "disabled"));
            throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,
                    ErrorCodes.ACCOUNT_DISABLED, "Account disabled", null, null);
        }
        if (!user.isVerified()) {
            throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,
                    ErrorCodes.EMAIL_NOT_VERIFIED, "Email not confirmed", null, null);
        }

        rateLimiter.clear(RateLimits.LOGIN_ACCOUNT, email);
        sessions.signIn(new SozPrincipal(user.id(), user.email().toLowerCase(Locale.ROOT), user.role(),
                user.locale()), http, response);
        users.updateLastSignIn(user.id());
        audit.record(user.id(), user.email(), AuditActions.SIGN_IN, "user", user.id(), Map.of());
        return me();
    }

    public void logout(HttpServletRequest http) {
        currentUser.find().ifPresent(principal ->
                audit.record(principal.id(), principal.email(), AuditActions.SIGN_OUT, "user", principal.id(), Map.of()));
        sessions.signOut(http);
    }

    // ---------------------------------------------------------------- forgotten password

    @Transactional
    public void forgot(AuthRequests.Forgot request, HttpServletRequest http) {
        String ip = clientAddress.of(http);
        rateLimiter.check(RateLimits.FORGOT, ip, RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        checkSpamTrap(request.website(), null);

        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String language = languages.resolve(request.language());
        Optional<User> found = users.findByEmail(email);
        if (found.isPresent() && found.get().enabled()) {
            User user = found.get();
            tokens.invalidateAll(user.id(), TokenService.PASSWORD_RESET);
            String token = tokens.create(user.id(), email, TokenService.PASSWORD_RESET, RESET_VALID);
            String userLanguage = languages.resolve(user.locale());
            MailTexts.MailContent mail = mailTexts.render("reset-password", userLanguage,
                    Map.of("name", user.displayName(),
                            "url", siteUrl(userLanguage, "/account/reset?token=" + token),
                            "minutes", "60"));
            outbox.queue(email, mail.subject(), mail.body(), null, userLanguage, "reset-password");
        }
        // The answer is the same whether or not the address exists.
    }

    @Transactional
    public void reset(AuthRequests.Reset request) {
        TokenService.TokenRow row = tokens.useOnce(request.token(), TokenService.PASSWORD_RESET);
        if (row.userId() == null) {
            throw ApiException.badRequest(ErrorCodes.TOKEN_INVALID, "Invalid link");
        }
        User user = users.findById(row.userId()).orElseThrow(() ->
                ApiException.badRequest(ErrorCodes.TOKEN_INVALID, "Invalid link"));
        checkPassword(request.password(), user.email());

        users.updatePassword(user.id(), passwordEncoder.encode(request.password()));
        users.markVerified(user.id());
        events.publishEvent(new EmailVerifiedEvent(user.id(), user.email()));
        tokens.invalidateAll(user.id(), TokenService.PASSWORD_RESET);
        sessions.endAllSessionsOf(user.email());
        audit.record(user.id(), user.email(), AuditActions.PASSWORD_RESET, "user", user.id(), Map.of());
    }

    @Transactional
    public void changePassword(AuthRequests.ChangePassword request) {
        SozPrincipal principal = currentUser.require();
        User user = users.findById(principal.id()).orElseThrow(ApiException::notFound);
        if (!passwordEncoder.matches(request.currentPassword(), user.passwordHash())) {
            throw ApiException.field(ErrorCodes.CREDENTIALS_INVALID, "currentPassword", "invalid");
        }
        checkPassword(request.newPassword(), user.email());
        users.updatePassword(user.id(), passwordEncoder.encode(request.newPassword()));
        sessions.endAllSessionsOf(user.email());
        audit.record(user.id(), user.email(), AuditActions.PASSWORD_CHANGED, "user", user.id(), Map.of());
    }

    // ---------------------------------------------------------------- shared checks

    /** Passwords are 10 to 72 bytes and never the email address itself (§11). */
    private void checkPassword(String password, String email) {
        byte[] bytes = password.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        if (bytes.length < 10 || bytes.length > 72) {
            throw ApiException.field(ErrorCodes.PASSWORD_WEAK, "password", "length");
        }
        if (email != null && password.trim().equalsIgnoreCase(email.trim())) {
            throw ApiException.field(ErrorCodes.PASSWORD_WEAK, "password", "equals.email");
        }
    }

    /**
     * Spam protection without a CAPTCHA (§11): a field a person never sees, and a form that was
     * filled in impossibly fast.
     */
    private void checkSpamTrap(String website, Long formOpenedAt) {
        if (website != null && !website.isBlank()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Invalid request");
        }
        if (formOpenedAt != null && formOpenedAt > 0) {
            long seconds = (System.currentTimeMillis() - formOpenedAt) / 1000;
            if (seconds < 2) {
                throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Invalid request");
            }
        }
    }

    private String siteUrl(String language, String path) {
        return properties.site().baseUrlWithoutSlash() + "/" + language + path;
    }

    private String trimmed(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
