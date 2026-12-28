package nl.sozpublishing.api.account;

import nl.sozpublishing.api.auth.User;
import nl.sozpublishing.api.auth.UserRepository;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SessionService;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The reader portal (R6.2). Everything here is about the person who is signed in: their own
 * orders, their own favourites, their own reviews, and their own data to take with them or to
 * have removed.
 */
@Service
public class AccountService {

    /** How long the bookkeeping must keep an address after an account is removed. */
    private static final int KEEP_YEARS = 7;

    private final AccountRepository accounts;
    private final UserRepository users;
    private final CurrentUser currentUser;
    private final PasswordEncoder passwordEncoder;
    private final SessionService sessions;
    private final AuditService audit;
    private final Languages languages;
    private final RateLimiter rateLimiter;
    private final PublicIds publicIds;

    public AccountService(AccountRepository accounts, UserRepository users, CurrentUser currentUser,
                          PasswordEncoder passwordEncoder, SessionService sessions, AuditService audit,
                          Languages languages, RateLimiter rateLimiter, PublicIds publicIds) {
        this.accounts = accounts;
        this.users = users;
        this.currentUser = currentUser;
        this.passwordEncoder = passwordEncoder;
        this.sessions = sessions;
        this.audit = audit;
        this.languages = languages;
        this.rateLimiter = rateLimiter;
        this.publicIds = publicIds;
    }

    public AccountDtos.Overview overview(String language) {
        long me = currentUser.requireId();
        String asked = languages.resolve(language);
        List<AccountDtos.OrderSummary> newest = accounts.orders(me, new PageQuery(0, 1, null));
        return new AccountDtos.Overview(
                nameOf(me),
                accounts.countOrdersWithStatus(me, List.of("QUOTE", "PENDING_PAYMENT", "PAID", "PACKED", "SHIPPED")),
                accounts.countOrdersWithStatus(me, List.of("PAID", "PACKED", "SHIPPED", "DELIVERED")),
                accounts.countFavourites(me),
                accounts.countReviews(me),
                newest.isEmpty() ? null : newest.getFirst(),
                accounts.nextEvents(asked, 3));
    }

    public AccountDtos.Profile profile() {
        long me = currentUser.requireId();
        AccountDtos.Profile profile = accounts.findProfile(me).orElseThrow(ApiException::notFound);
        return withMail(me, profile);
    }

    @Transactional
    public AccountDtos.Profile updateProfile(AccountRequests.ProfileUpdate update) {
        long me = currentUser.requireId();
        accounts.updateProfile(me, update, languages.resolve(update.locale()));
        return profile();
    }

    @Transactional
    public AccountDtos.MailChoices saveMailChoices(AccountRequests.MailChoices choices, String consentText) {
        long me = currentUser.requireId();
        String email = emailOf(me);
        accounts.saveMailChoices(me, email, languages.resolve(null), choices,
                choices.marketingConsent() ? consentText : null);
        return accounts.mailChoices(me, email);
    }

    public PagedResult<AccountDtos.OrderSummary> orders(PageQuery page) {
        long me = currentUser.requireId();
        return PagedResult.of(accounts.orders(me, page), page, accounts.countOrders(me));
    }

    public AccountDtos.OrderSummary order(String number) {
        return accounts.order(currentUser.requireId(), number).orElseThrow(ApiException::notFound);
    }

    public List<AccountDtos.FavouriteBook> favourites(String language) {
        return accounts.favourites(currentUser.requireId(), languages.resolve(language));
    }

    @Transactional
    public void addFavourite(UUID book) {
        long bookId = publicIds.require("books", book);
        if (!accounts.addFavourite(currentUser.requireId(), bookId)) {
            throw ApiException.notFound();
        }
    }

    @Transactional
    public void removeFavourite(UUID book) {
        accounts.removeFavourite(currentUser.requireId(), publicIds.require("books", book));
    }

    public List<AccountDtos.MyReview> reviews(String language) {
        return accounts.reviews(currentUser.requireId(), languages.resolve(language));
    }

    /**
     * A review can be written for a book the reader has paid for. It waits for the office to read
     * it before it appears on the book page (R8.2).
     */
    @Transactional
    public List<AccountDtos.MyReview> saveReview(AccountRequests.ReviewSubmission review, String language) {
        long me = currentUser.requireId();
        rateLimiter.check(RateLimits.REVIEW, String.valueOf(me),
                RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        long bookId = publicIds.require("books", review.bookId());
        if (!accounts.hasBought(me, bookId)) {
            throw ApiException.badRequest(ErrorCodes.FORBIDDEN,
                    "A review is only possible for a book you have bought");
        }
        accounts.saveReview(me, bookId, review);
        return accounts.reviews(me, languages.resolve(language));
    }

    @Transactional
    public void removeReview(UUID review) {
        if (!accounts.removeReview(currentUser.requireId(), publicIds.require("reviews", review))) {
            throw ApiException.notFound();
        }
    }

    public List<AccountDtos.Offer> offers(String language) {
        return accounts.offers(languages.resolve(language));
    }

    public List<AccountDtos.Invitation> invitations(String language) {
        return accounts.nextEvents(languages.resolve(language), 20);
    }

    /** Everything we hold about this reader, as one JSON file they can keep (§13). */
    public Map<String, Object> export() {
        long me = currentUser.requireId();
        audit.record(me, emailOf(me), AuditActions.ACCOUNT_EXPORTED, "user", me, Map.of());
        return accounts.exportOf(me);
    }

    /**
     * Removing an account. The person goes, the bookkeeping stays: orders keep their numbers and
     * amounts but lose every link to the person, and an address stays only as long as the tax
     * rules ask for it.
     */
    @Transactional
    public void deleteAccount(AccountRequests.DeleteAccount request) {
        long me = currentUser.requireId();
        User user = users.findById(me).orElseThrow(ApiException::notFound);
        if (!request.confirmed() || !passwordEncoder.matches(request.password(), user.passwordHash())) {
            throw ApiException.badRequest(ErrorCodes.CREDENTIALS_INVALID, "Wrong password");
        }
        if ("OWNER".equals(user.role()) && users.countActiveOwners() <= 1) {
            throw ApiException.conflict(ErrorCodes.LAST_OWNER, "The last owner cannot be removed");
        }

        String placeholder = "removed-" + me + "@soz.invalid";
        accounts.anonymise(me, placeholder, lockedHash(), KEEP_YEARS);
        audit.renameActor(me, placeholder);
        audit.record(null, placeholder, AuditActions.ACCOUNT_DELETED, "user", me,
                Map.of("keepYears", KEEP_YEARS));
        sessions.endAllSessionsOf(user.email());
    }

    private AccountDtos.Profile withMail(long me, AccountDtos.Profile profile) {
        return new AccountDtos.Profile(
                profile.email(), profile.role(), profile.firstName(), profile.lastName(), profile.phone(),
                profile.addressLine1(), profile.addressLine2(), profile.postalCode(), profile.city(),
                profile.country(), profile.locale(), profile.emailVerified(), profile.memberSince(),
                accounts.mailChoices(me, profile.email()));
    }

    private String nameOf(long me) {
        return users.findById(me)
                .map(user -> {
                    String first = user.firstName() == null ? "" : user.firstName();
                    String last = user.lastName() == null ? "" : user.lastName();
                    String name = (first + " " + last).trim();
                    return name.isBlank() ? user.email() : name;
                })
                .orElseThrow(ApiException::notFound);
    }

    private String emailOf(long me) {
        return users.findById(me).map(User::email).orElseThrow(ApiException::notFound);
    }

    /** A hash nobody can sign in with, so the empty shell of a removed account stays closed. */
    private String lockedHash() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return passwordEncoder.encode(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
    }
}
