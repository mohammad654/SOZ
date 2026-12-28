package nl.sozpublishing.api.account;

import tools.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import nl.sozpublishing.api.auth.AuthRequests;
import nl.sozpublishing.api.auth.AuthService;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The reader portal (R6.2). Everything under /account belongs to the person who is signed in; the
 * security rules let nobody else in, and every query asks for their own id as well.
 */
@RestController
@RequestMapping("/api/v1/account")
public class AccountController {

    private static final String CONSENT_TEXT_VERSION = "mail-consent-2026-12";

    private final AccountService accounts;
    private final AuthService auth;
    private final ObjectMapper mapper;

    public AccountController(AccountService accounts, AuthService auth, ObjectMapper mapper) {
        this.accounts = accounts;
        this.auth = auth;
        this.mapper = mapper;
    }

    @GetMapping("/overview")
    public AccountDtos.Overview overview(@RequestParam(required = false) String lang) {
        return accounts.overview(lang);
    }

    @GetMapping("/profile")
    public AccountDtos.Profile profile() {
        return accounts.profile();
    }

    @PutMapping("/profile")
    public AccountDtos.Profile updateProfile(@RequestBody @Valid AccountRequests.ProfileUpdate update) {
        return accounts.updateProfile(update);
    }

    @PutMapping("/mail-choices")
    public AccountDtos.MailChoices mailChoices(@RequestBody @Valid AccountRequests.MailChoices choices) {
        return accounts.saveMailChoices(choices, CONSENT_TEXT_VERSION);
    }

    @PostMapping("/password")
    public ResponseEntity<Void> password(@RequestBody @Valid AuthRequests.ChangePassword request) {
        auth.changePassword(request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/orders")
    public PagedResult<AccountDtos.OrderSummary> orders(@RequestParam(required = false) Integer page,
                                                        @RequestParam(required = false) Integer size) {
        return accounts.orders(PageQuery.of(page, size, null));
    }

    @GetMapping("/orders/{number}")
    public AccountDtos.OrderSummary order(@PathVariable String number) {
        return accounts.order(number);
    }

    @GetMapping("/favourites")
    public List<AccountDtos.FavouriteBook> favourites(@RequestParam(required = false) String lang) {
        return accounts.favourites(lang);
    }

    @PostMapping("/favourites/{bookId}")
    public ResponseEntity<Void> addFavourite(@PathVariable UUID bookId) {
        accounts.addFavourite(bookId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/favourites/{bookId}")
    public ResponseEntity<Void> removeFavourite(@PathVariable UUID bookId) {
        accounts.removeFavourite(bookId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/reviews")
    public List<AccountDtos.MyReview> reviews(@RequestParam(required = false) String lang) {
        return accounts.reviews(lang);
    }

    @PostMapping("/reviews")
    public List<AccountDtos.MyReview> saveReview(@RequestBody @Valid AccountRequests.ReviewSubmission review,
                                                 @RequestParam(required = false) String lang) {
        return accounts.saveReview(review, lang);
    }

    @DeleteMapping("/reviews/{id}")
    public ResponseEntity<Void> removeReview(@PathVariable UUID id) {
        accounts.removeReview(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/offers")
    public List<AccountDtos.Offer> offers(@RequestParam(required = false) String lang) {
        return accounts.offers(lang);
    }

    @GetMapping("/invitations")
    public List<AccountDtos.Invitation> invitations(@RequestParam(required = false) String lang) {
        return accounts.invitations(lang);
    }

    /** My data as one JSON file, as §13 asks. */
    @GetMapping("/export")
    public ResponseEntity<Resource> export() throws java.io.IOException {
        Map<String, Object> data = accounts.export();
        byte[] body = mapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(data);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"soz-account.json\"")
                .contentType(MediaType.APPLICATION_JSON)
                .contentLength(body.length)
                .body(new ByteArrayResource(body));
    }

    @PostMapping("/delete")
    public ResponseEntity<Void> delete(@RequestBody @Valid AccountRequests.DeleteAccount request) {
        accounts.deleteAccount(request);
        return ResponseEntity.noContent().build();
    }
}
