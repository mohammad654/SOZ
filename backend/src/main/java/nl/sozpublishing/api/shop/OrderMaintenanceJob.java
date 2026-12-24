package nl.sozpublishing.api.shop;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Housekeeping for the shop (§10). Orders that were never paid in time are closed and their copies
 * go back, but never before the provider has been asked: a payment that came through at the last
 * second must not lose its order.
 */
@Component
public class OrderMaintenanceJob {

    private static final Logger log = LoggerFactory.getLogger(OrderMaintenanceJob.class);
    private static final int BATCH = 50;

    private final OrderRepository orders;
    private final PaymentRepository payments;
    private final PaymentService paymentService;
    private final OrderService orderService;

    public OrderMaintenanceJob(OrderRepository orders, PaymentRepository payments,
                               PaymentService paymentService, OrderService orderService) {
        this.orders = orders;
        this.payments = payments;
        this.paymentService = paymentService;
        this.orderService = orderService;
    }

    @Scheduled(fixedDelay = 300_000, initialDelay = 60_000)
    public void closeOverduePayments() {
        List<OrderRow> overdue = orders.findOverduePayments(BATCH);
        for (OrderRow order : overdue) {
            try {
                payments.findNewestOf(order.id())
                        .ifPresent(payment -> paymentService.refresh(payment.providerPaymentId()));
                OrderRow latest = orders.findById(order.id()).orElse(order);
                if ("PENDING_PAYMENT".equals(latest.status())) {
                    orderService.failPayment(latest.id(), "EXPIRED");
                    log.info("Order {} ran out of time and was closed", latest.number());
                }
            } catch (RuntimeException e) {
                log.warn("Could not finish order {}: {}", order.number(), e.getMessage());
            }
        }
    }

    /** Quotes that have passed their date are marked, so the shop stops offering an old price. */
    @Scheduled(cron = "0 45 3 * * *", zone = "Europe/Amsterdam")
    public void expirePassedQuotes() {
        int expired = orders.expirePassedQuotes();
        if (expired > 0) {
            log.info("{} quotes passed their date", expired);
        }
    }
}
