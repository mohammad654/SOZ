package nl.sozpublishing.api.shop;

import jakarta.servlet.http.HttpServletRequest;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;

/**
 * The quote (R5.4, D-12). Before anything is ordered the visitor sees every book, the shipping,
 * the discount and the total on a page of their own, with a private link they can print or send
 * on. A quote holds until its date, also when a price changes afterwards (§10).
 */
@Service
public class QuoteService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final QuoteCalculator calculator;
    private final OrderRepository orders;
    private final OrderMapper mapper;
    private final ShopMails mails;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    private final CurrentUser currentUser;
    private final Languages languages;
    private final SozProperties properties;

    public QuoteService(QuoteCalculator calculator, OrderRepository orders, OrderMapper mapper,
                        ShopMails mails, RateLimiter rateLimiter, ClientAddress clientAddress,
                        CurrentUser currentUser, Languages languages, SozProperties properties) {
        this.calculator = calculator;
        this.orders = orders;
        this.mapper = mapper;
        this.mails = mails;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
        this.currentUser = currentUser;
        this.languages = languages;
        this.properties = properties;
    }

    /** What the basket costs right now. Nothing is saved; the page may ask as often as it likes. */
    public OrderDto preview(List<ShopRequests.CartLine> items, String country, String discountCode,
                            String language) {
        if (items == null || items.isEmpty()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "The basket is empty");
        }
        String asked = languages.resolve(language);
        PricedOrder priced = calculator.price(items, country, discountCode, asked);
        return mapper.toQuoteDto(priced, null, asked);
    }

    /** Saves the quote, so it has a number, a private link and a date. */
    @Transactional
    public OrderDto create(ShopRequests.QuoteRequest request, HttpServletRequest http) {
        rateLimiter.check(RateLimits.QUOTE, clientAddress.of(http),
                RateLimits.SHOP_LIMIT, RateLimits.SHOP_WINDOW);
        if (request.website() != null && !request.website().isBlank()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Invalid request");
        }

        String language = languages.resolve(request.language());
        PricedOrder priced = calculator.price(request.items(), request.country(),
                request.discountCode(), language);

        Instant expiresAt = Instant.now().plus(Duration.ofDays(properties.shop().quoteValidDays()));
        String number = orders.nextNumber();
        String token = newToken();
        long id = orders.insertQuote(number, token, currentUser.idOrNull(), request, language, priced,
                expiresAt);
        orders.insertItems(id, priced.lines());

        OrderRow saved = orders.findById(id).orElseThrow(ApiException::notFound);
        mails.quoteCreated(saved);
        return mapper.toDto(saved, orders.itemsOf(id), null);
    }

    /** A quote or an order read by its own secret link. An unknown link is simply not found. */
    public OrderDto byToken(String token) {
        OrderRow order = orders.findByToken(token).orElseThrow(ApiException::notFound);
        return mapper.toDto(order, orders.itemsOf(order.id()), null);
    }

    static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
