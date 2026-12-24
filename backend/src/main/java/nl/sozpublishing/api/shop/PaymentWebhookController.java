package nl.sozpublishing.api.shop;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The webhook of the payment provider. Its body is never trusted: it gives an id, and we ask the
 * provider ourselves what happened. The answer is always 200, so a provider does not keep trying
 * for something we have already seen.
 */
@RestController
@RequestMapping("/api/v1/webhooks")
public class PaymentWebhookController {

    private final PaymentService payments;

    public PaymentWebhookController(PaymentService payments) {
        this.payments = payments;
    }

    @PostMapping("/payments")
    public ResponseEntity<Void> payment(@RequestParam(name = "id", required = false) String id) {
        if (id != null && !id.isBlank() && id.length() <= 64) {
            payments.refresh(id.trim());
        }
        return ResponseEntity.status(HttpStatus.OK).build();
    }
}
