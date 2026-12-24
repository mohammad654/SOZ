package nl.sozpublishing.api.shop;

import jakarta.servlet.http.HttpServletRequest;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.db.SqlTime;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import nl.sozpublishing.api.common.ratelimit.RateLimiter;
import nl.sozpublishing.api.common.ratelimit.RateLimits;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Withdrawal in two steps (D-10). Step one looks the order up, step two saves it and sends the
 * confirmation with date and time. The answer never says whether an order number exists under
 * another email: a wrong pair simply finds nothing.
 */
@Service
public class WithdrawalService {

    private final JdbcClient db;
    private final OrderRepository orders;
    private final ShopMails mails;
    private final AuditService audit;
    private final RateLimiter rateLimiter;
    private final ClientAddress clientAddress;
    private final OrderMapper mapper;

    public WithdrawalService(JdbcClient db, OrderRepository orders, ShopMails mails, AuditService audit,
                             RateLimiter rateLimiter, ClientAddress clientAddress, OrderMapper mapper) {
        this.db = db;
        this.orders = orders;
        this.mails = mails;
        this.audit = audit;
        this.rateLimiter = rateLimiter;
        this.clientAddress = clientAddress;
        this.mapper = mapper;
    }

    /** Step one: what the visitor is about to withdraw from. */
    public Found check(ShopRequests.WithdrawalCheck request, HttpServletRequest http) {
        rateLimiter.check(RateLimits.WITHDRAWAL, clientAddress.of(http),
                RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        OrderRow order = find(request.orderNumber(), request.email());
        List<OrderItemRow> items = orders.itemsOf(order.id());
        OrderDto dto = mapper.toDto(order, items, null);
        if (!dto.withdrawable()) {
            throw ApiException.badRequest(ErrorCodes.ORDER_STATE_INVALID,
                    "This order is outside the withdrawal period");
        }
        return new Found(order.number(), order.total(), order.paidAt(), dto.lines());
    }

    /** Step two: save it, and only now. */
    @Transactional
    public Receipt confirm(ShopRequests.WithdrawalConfirm request, HttpServletRequest http) {
        rateLimiter.check(RateLimits.WITHDRAWAL, clientAddress.of(http),
                RateLimits.FORM_LIMIT, RateLimits.FORM_WINDOW);
        if (!request.confirmed()) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "Not confirmed");
        }
        OrderRow order = find(request.orderNumber(), request.email());
        Instant moment = Instant.now();

        Optional<Long> existing = db.sql("SELECT id FROM withdrawals WHERE order_id = :id ORDER BY id LIMIT 1")
                .param("id", order.id())
                .query(Long.class)
                .optional();
        if (existing.isEmpty()) {
            db.sql("""
                    INSERT INTO withdrawals (order_id, email, reason, confirmed_at)
                    VALUES (:orderId, :email, :reason, :moment)
                    """)
                    .param("orderId", order.id())
                    .param("email", order.email())
                    .param("reason", request.reason() == null || request.reason().isBlank()
                            ? null : request.reason().trim())
                    .param("moment", SqlTime.at(moment))
                    .update();
            mails.withdrawalConfirmed(order, moment);
            audit.record(order.userId(), order.email(), AuditActions.WITHDRAWAL, "order", order.id(),
                    Map.of("number", order.number()));
        }
        return new Receipt(order.number(), moment);
    }

    private OrderRow find(String number, String email) {
        OrderRow order = orders.findByNumberAndEmail(number, email).orElseThrow(ApiException::notFound);
        if (!order.isPaid()) {
            throw ApiException.notFound();
        }
        return order;
    }

    public record Found(String number, BigDecimal total, Instant paidAt, List<OrderDto.Line> lines) {
    }

    public record Receipt(String number, Instant confirmedAt) {
    }
}
