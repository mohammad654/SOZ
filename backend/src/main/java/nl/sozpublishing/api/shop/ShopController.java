package nl.sozpublishing.api.shop;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** The shop, for everyone: basket price, quote, order, payment and withdrawal (R5.3, R5.4, D-10). */
@RestController
@RequestMapping("/api/v1/public")
public class ShopController {

    private final QuoteService quotes;
    private final OrderService ordersService;
    private final WithdrawalService withdrawals;
    private final ShippingRepository shipping;

    public ShopController(QuoteService quotes, OrderService ordersService,
                          WithdrawalService withdrawals, ShippingRepository shipping) {
        this.quotes = quotes;
        this.ordersService = ordersService;
        this.withdrawals = withdrawals;
        this.shipping = shipping;
    }

    /** What the basket costs, without saving anything. */
    @PostMapping("/cart/price")
    public OrderDto price(@RequestBody @Valid CartPriceRequest request) {
        return quotes.preview(request.items(), request.country(), request.discountCode(), request.language());
    }

    /** The quote itself: saved, numbered and reachable by its own private link (R5.4). */
    @PostMapping("/quotes")
    public OrderDto createQuote(@RequestBody @Valid ShopRequests.QuoteRequest request,
                                HttpServletRequest http) {
        return quotes.create(request, http);
    }

    @GetMapping("/quotes/{token}")
    public OrderDto quote(@PathVariable String token) {
        return quotes.byToken(token);
    }

    /** "Order and pay": the quote becomes an order and the payment is created. */
    @PostMapping("/quotes/{token}/order")
    public OrderDto order(@PathVariable String token,
                          @RequestBody(required = false) @Valid ShopRequests.PlaceOrderRequest request,
                          HttpServletRequest http) {
        return ordersService.placeFromQuote(token, request, http);
    }

    @GetMapping("/orders/{token}")
    public OrderDto order(@PathVariable String token) {
        return ordersService.byToken(token);
    }

    /** Paying again after a failed attempt, on the same order. */
    @PostMapping("/orders/{token}/pay")
    public OrderDto payAgain(@PathVariable String token,
                             @RequestParam(required = false) String method,
                             HttpServletRequest http) {
        return ordersService.payAgain(token, method, http);
    }

    @GetMapping("/shipping-rates")
    public List<ShippingRepository.ShippingRate> shippingRates() {
        return shipping.findAll();
    }

    @PostMapping("/withdrawals/check")
    public WithdrawalService.Found checkWithdrawal(@RequestBody @Valid ShopRequests.WithdrawalCheck request,
                                                   HttpServletRequest http) {
        return withdrawals.check(request, http);
    }

    @PostMapping("/withdrawals")
    public WithdrawalService.Receipt confirmWithdrawal(
            @RequestBody @Valid ShopRequests.WithdrawalConfirm request, HttpServletRequest http) {
        return withdrawals.confirm(request, http);
    }

    /** The basket as the browser keeps it: ids, quantities, a country, maybe a code. */
    public record CartPriceRequest(
            @NotEmpty @Size(max = 50) @Valid List<ShopRequests.CartLine> items,
            @Size(max = 2) String country,
            @Size(max = 40) String discountCode,
            @Size(max = 5) String language) {
    }
}
