package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.shop.payment.PaymentGateway;
import nl.sozpublishing.api.shop.payment.PaymentGateways;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

/**
 * Reading the state of a payment. A webhook only says "something changed about this id"; the state
 * itself we always ask the provider for, and we check that the amount, the currency and the order
 * are the ones we expect before anything is marked paid (§10).
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final PaymentRepository payments;
    private final OrderRepository orders;
    private final PaymentGateways gateways;
    private final OrderService orderService;
    private final AuditService audit;

    public PaymentService(PaymentRepository payments, OrderRepository orders, PaymentGateways gateways,
                          OrderService orderService, AuditService audit) {
        this.payments = payments;
        this.orders = orders;
        this.gateways = gateways;
        this.orderService = orderService;
        this.audit = audit;
    }

    /**
     * Brings one payment up to date. Doing this twice with the same message changes nothing, so a
     * provider may send its webhook as often as it likes.
     */
    @Transactional
    public void refresh(String providerPaymentId) {
        Optional<PaymentRepository.PaymentRow> found = payments.findByProviderId(providerPaymentId);
        if (found.isEmpty()) {
            log.info("A payment message arrived for an id we do not know");
            return;
        }
        PaymentRepository.PaymentRow payment = found.get();
        OrderRow order = orders.findById(payment.orderId()).orElse(null);
        if (order == null) {
            log.warn("Payment {} belongs to an order that no longer exists", payment.id());
            return;
        }

        PaymentGateway gateway = gateways.of(payment.provider());
        PaymentGateway.State state = gateway.status(providerPaymentId);

        if (state.isPaid() && !amountMatches(state, payment, order)) {
            payments.updateStatus(payment.id(), "FAILED", state.method(), "amount does not match the order");
            log.warn("Payment {} says paid, but the amount does not match order {}", payment.id(),
                    order.number());
            audit.record(null, order.email(), AuditActions.PAYMENT_UPDATED, "payment", payment.id(),
                    Map.of("status", "FAILED", "reason", "amount mismatch"));
            return;
        }

        if (!state.status().equals(payment.status())) {
            payments.updateStatus(payment.id(), state.status(), state.method(), state.failureReason());
            audit.record(null, order.email(), AuditActions.PAYMENT_UPDATED, "payment", payment.id(),
                    Map.of("status", state.status(), "order", order.number()));
        }

        if (state.isPaid()) {
            orderService.markPaid(order.id());
        } else if (state.isFinalFailure()) {
            orderService.failPayment(order.id(), state.status());
        }
    }

    private static boolean amountMatches(PaymentGateway.State state, PaymentRepository.PaymentRow payment,
                                         OrderRow order) {
        BigDecimal amount = state.amount();
        if (amount == null) {
            return false;
        }
        boolean sameAmount = amount.compareTo(payment.amount()) == 0
                && amount.compareTo(order.total()) == 0;
        boolean sameCurrency = state.currency() == null
                || state.currency().equalsIgnoreCase(order.currency());
        return sameAmount && sameCurrency;
    }
}
