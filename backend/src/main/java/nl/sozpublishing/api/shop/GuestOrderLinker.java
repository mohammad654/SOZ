package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.auth.EmailVerifiedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Guests can order without an account (D-11). When someone later confirms an account with the
 * same address, their earlier orders are linked to it, so they can follow them in the portal.
 */
@Component
public class GuestOrderLinker {

    private static final Logger log = LoggerFactory.getLogger(GuestOrderLinker.class);

    private final OrderRepository orders;

    public GuestOrderLinker(OrderRepository orders) {
        this.orders = orders;
    }

    @EventListener
    @Transactional
    public void onEmailVerified(EmailVerifiedEvent event) {
        int linked = orders.attachToUser(event.userId(), event.email());
        if (linked > 0) {
            log.info("Linked {} guest orders to a confirmed account", linked);
        }
    }
}
