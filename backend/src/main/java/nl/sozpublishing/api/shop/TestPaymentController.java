package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.shop.payment.TestGateway;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The local test gateway's own page (guardrail 4). It exists only outside production, takes no
 * money and holds no card details: it simply lets a developer choose what the provider would have
 * answered.
 */
@RestController
@RequestMapping("/api/v1/public/test-payments")
@Profile("!prod")
public class TestPaymentController {

    private final TestGateway gateway;
    private final PaymentService payments;
    private final PaymentRepository paymentRepository;
    private final OrderRepository orders;

    public TestPaymentController(TestGateway gateway, PaymentService payments,
                                 PaymentRepository paymentRepository, OrderRepository orders) {
        this.gateway = gateway;
        this.payments = payments;
        this.paymentRepository = paymentRepository;
        this.orders = orders;
    }

    @GetMapping("/{paymentId}")
    public TestPaymentView view(@PathVariable String paymentId) {
        PaymentRepository.PaymentRow payment = paymentRepository.findByProviderId(paymentId)
                .orElseThrow(ApiException::notFound);
        if (!gateway.knows(paymentId)) {
            throw ApiException.notFound();
        }
        String orderToken = orders.findById(payment.orderId()).map(OrderRow::token).orElse(null);
        return new TestPaymentView(paymentId, payment.amount(), payment.currency(), payment.status(),
                orderToken);
    }

    @PostMapping("/{paymentId}")
    public TestPaymentView decide(@PathVariable String paymentId, @RequestParam String outcome) {
        paymentRepository.findByProviderId(paymentId).orElseThrow(ApiException::notFound);
        gateway.decide(paymentId, outcome);
        payments.refresh(paymentId);
        return view(paymentId);
    }

    public record TestPaymentView(String paymentId, java.math.BigDecimal amount, String currency,
                                  String status, String orderToken) {
    }
}
