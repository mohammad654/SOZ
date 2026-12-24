package nl.sozpublishing.api.marketing;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Signing up for the newsletter, confirming it and leaving it again. */
@RestController
@RequestMapping("/api/v1/public/newsletter")
public class PublicNewsletterController {

    private final NewsletterService newsletter;

    public PublicNewsletterController(NewsletterService newsletter) {
        this.newsletter = newsletter;
    }

    @PostMapping
    public ResponseEntity<Void> subscribe(@Valid @RequestBody MarketingRequests.SubscribeForm form,
                                          HttpServletRequest http) {
        newsletter.subscribe(form, http);
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/confirm")
    public MarketingDtos.Subscription confirm(@Valid @RequestBody MarketingRequests.TokenForm form) {
        return newsletter.confirm(form.token());
    }

    @PostMapping("/unsubscribe")
    public MarketingDtos.Subscription unsubscribe(@Valid @RequestBody MarketingRequests.TokenForm form) {
        return newsletter.unsubscribe(form.token());
    }
}
