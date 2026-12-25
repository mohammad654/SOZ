package nl.sozpublishing.api.shop;

import jakarta.servlet.http.HttpServletRequest;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import nl.sozpublishing.api.shop.payment.PaymentGateway;
import nl.sozpublishing.api.shop.payment.PaymentGateways;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Ordering and paying (§10). The order takes its lines from the quote, the stock goes down in one
 * statement per book, and the status of a payment always comes from the provider.
 */
@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository orders;
    private final PaymentRepository payments;
    private final DiscountRepository discounts;
    private final OrderMapper mapper;
    private final PaymentGateways gateways;
    private final SalesLedger ledger;
    private final ShopMails mails;
    private final AuditService audit;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    private final SozProperties properties;
    private final TransactionTemplate transactions;

    public OrderService(OrderRepository orders, PaymentRepository payments, DiscountRepository discounts,
                        OrderMapper mapper, PaymentGateways gateways, SalesLedger ledger, ShopMails mails,
                        AuditService audit, RateLimiter rateLimiter, ClientAddress clientAddress,
                        SozProperties properties, TransactionTemplate transactions) {
        this.orders = orders;
        this.payments = payments;
        this.discounts = discounts;
        this.mapper = mapper;
        this.gateways = gateways;
        this.ledger = ledger;
        this.mails = mails;
        this.audit = audit;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
        this.properties = properties;
        this.transactions = transactions;
    }

    /**
     * Turns a quote into an order and creates the payment. If one book has too few copies, nothing
     * is saved and the answer says which book it was. The provider is asked for a checkout link
     * only after the order is committed, so a slow provider never holds the stock rows (§21.4).
     */
    public OrderDto placeFromQuote(String token, ShopRequests.PlaceOrderRequest request,
                                   HttpServletRequest http) {
        rateLimiter.check(RateLimits.ORDER, clientAddress.of(http),
                RateLimits.SHOP_LIMIT, RateLimits.SHOP_WINDOW);
        Placed placed = transactions.execute(status -> takeStockAndPlace(token));
        String checkoutUrl = startPayment(placed.order(), request == null ? null : request.method());
        return mapper.toDto(placed.order(), placed.items(), checkoutUrl);
    }

    /** The database half of placing an order: stock, status, discount code, mail and audit. */
    private Placed takeStockAndPlace(String token) {
        OrderRow quote = orders.findByToken(token).orElseThrow(ApiException::notFound);
        if (!quote.isQuote()) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "This quote is already an order");
        }
        if (!quote.quoteStillValid(Instant.now())) {
            throw ApiException.badRequest(ErrorCodes.QUOTE_EXPIRED, "This quote has passed its date");
        }

        List<OrderItemRow> items = orders.itemsOf(quote.id());
        for (OrderItemRow item : items) {
            if (item.bookId() == null || !orders.takeStock(item.bookId(), item.quantity())) {
                throw ApiException.conflict(ErrorCodes.OUT_OF_STOCK,
                        "Not enough copies of " + item.title(),
                        Map.of("book", item.title(), "slug", item.slug() == null ? "" : item.slug()));
            }
            orders.recordStockMovement(item.bookId(), -item.quantity(), "SALE", quote.id(), null);
        }

        Instant due = Instant.now().plus(Duration.ofMinutes(properties.shop().paymentTimeoutMinutes()));
        orders.toPendingPayment(quote.id(), due);
        if (quote.discountCode() != null) {
            discounts.countUse(quote.discountCode());
        }

        OrderRow order = orders.findById(quote.id()).orElseThrow(ApiException::notFound);
        mails.orderPlaced(order);
        audit.record(order.userId(), order.email(), AuditActions.ORDER_STATUS, "order", order.id(),
                Map.of("status", "PENDING_PAYMENT"));
        return new Placed(order, items);
    }

    /** An order and its lines, as they were saved. */
    private record Placed(OrderRow order, List<OrderItemRow> items) {
    }

    /** A second attempt for an order that was never paid, without a new order or a second payment. */
    public OrderDto payAgain(String token, String method, HttpServletRequest http) {
        rateLimiter.check(RateLimits.ORDER, clientAddress.of(http),
                RateLimits.SHOP_LIMIT, RateLimits.SHOP_WINDOW);
        OrderRow order = orders.findByToken(token).orElseThrow(ApiException::notFound);
        if (!"PENDING_PAYMENT".equals(order.status())) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "This order is not waiting for payment");
        }
        String checkoutUrl = startPayment(order, method);
        return mapper.toDto(order, orders.itemsOf(order.id()), checkoutUrl);
    }

    private String startPayment(OrderRow order, String method) {
        PaymentGateway gateway = gateways.current();
        String stillOpen = openCheckoutUrl(order, gateway, method);
        if (stillOpen != null) {
            return stillOpen;
        }
        PaymentGateway.Created created = gateway.create(new PaymentGateway.Request(
                order.number(),
                order.total(),
                order.currency(),
                "Soz Publishing " + order.number(),
                properties.site().baseUrlWithoutSlash() + "/" + order.language() + "/order/" + order.token(),
                webhookUrl(),
                method,
                order.language()));
        payments.insert(order.id(), gateway.provider(), created.providerPaymentId(), order.total(),
                order.currency(), created.method(), created.checkoutUrl());
        return created.checkoutUrl();
    }

    /**
     * A second attempt sends the visitor back to the payment that is still open, so one order
     * never carries two payments that could both be paid. A payment that failed, was cancelled or
     * ran out is left as it is and a new one is made.
     */
    private String openCheckoutUrl(OrderRow order, PaymentGateway gateway, String method) {
        return payments.findNewestOf(order.id())
                .filter(payment -> "OPEN".equals(payment.status()))
                .filter(payment -> payment.checkoutUrl() != null && !payment.checkoutUrl().isBlank())
                .filter(payment -> gateway.provider().equals(payment.provider()))
                .filter(payment -> order.total().compareTo(payment.amount()) == 0)
                .filter(payment -> method == null || method.isBlank() || method.equals(payment.method()))
                .filter(payment -> "OPEN".equals(gateway.status(payment.providerPaymentId()).status()))
                .map(PaymentRepository.PaymentRow::checkoutUrl)
                .orElse(null);
    }

    private String webhookUrl() {
        String configured = properties.payments().webhookUrl();
        if (configured != null && !configured.isBlank()) {
            return configured;
        }
        return properties.site().baseUrlWithoutSlash() + "/api/v1/webhooks/payments";
    }

    /**
     * The order is paid. Handling the same message twice changes nothing: the update only works
     * once, and only then are the sales rows written and the mail sent.
     */
    @Transactional
    public void markPaid(long orderId) {
        if (!orders.markPaid(orderId)) {
            return;
        }
        OrderRow order = orders.findById(orderId).orElseThrow(ApiException::notFound);
        List<OrderItemRow> items = orders.itemsOf(orderId);
        ledger.recordWebshopSale(order, items);
        mails.orderPaid(order, items);
        audit.record(order.userId(), order.email(), AuditActions.ORDER_STATUS, "order", orderId,
                Map.of("status", "PAID", "total", order.total().toPlainString()));
    }

    /** A payment that failed, was cancelled or ran out of time. The copies go back on the shelf. */
    @Transactional
    public void failPayment(long orderId, String status) {
        OrderRow order = orders.findById(orderId).orElseThrow(ApiException::notFound);
        if (order.isPaid()) {
            log.warn("Order {} is paid; a late {} message is ignored", order.number(), status);
            return;
        }
        String newStatus = "EXPIRED".equals(status) ? "EXPIRED" : "CANCELLED";
        boolean moved = orders.markStatus(orderId, newStatus,
                "EXPIRED".equals(newStatus) ? "" : "cancelled_at",
                List.of("PENDING_PAYMENT", "QUOTE"));
        if (moved) {
            returnStock(order);
            mails.orderCancelled(order);
            audit.record(order.userId(), order.email(), AuditActions.ORDER_STATUS, "order", orderId,
                    Map.of("status", newStatus));
        }
    }

    /** Gives the copies back, once, and writes a movement for each book. */
    @Transactional
    public void returnStock(OrderRow order) {
        if (!orders.claimStockReturn(order.id())) {
            return;
        }
        for (OrderItemRow item : orders.itemsOf(order.id())) {
            if (item.bookId() == null) {
                continue;
            }
            orders.takeStock(item.bookId(), -item.quantity());
            orders.recordStockMovement(item.bookId(), item.quantity(), "RETURN", order.id(),
                    "Order " + order.number());
        }
    }

    public OrderDto byToken(String token) {
        OrderRow order = orders.findByToken(token).orElseThrow(ApiException::notFound);
        String checkoutUrl = "PENDING_PAYMENT".equals(order.status())
                ? payments.findNewestOf(order.id()).map(PaymentRepository.PaymentRow::checkoutUrl).orElse(null)
                : null;
        return mapper.toDto(order, orders.itemsOf(order.id()), checkoutUrl);
    }
}
