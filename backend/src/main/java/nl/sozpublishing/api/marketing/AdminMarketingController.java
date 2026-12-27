package nl.sozpublishing.api.marketing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Campaigns and the mail queue, for staff and the owner. */
@RestController
@RequestMapping("/api/v1/admin")
@Validated
@PreAuthorize("hasAnyRole('STAFF','OWNER')")
public class AdminMarketingController {

    private final CampaignService campaigns;
    private final MailQueueService mail;

    public AdminMarketingController(CampaignService campaigns, MailQueueService mail) {
        this.campaigns = campaigns;
        this.mail = mail;
    }

    @GetMapping("/campaigns")
    public List<MarketingDtos.CampaignRow> campaigns(@RequestParam(required = false) String status) {
        return campaigns.campaigns(status);
    }

    @GetMapping("/campaigns/{id}")
    public MarketingDtos.CampaignDetail campaign(@PathVariable @Min(1) long id) {
        return campaigns.campaign(id);
    }

    @PostMapping("/campaigns")
    public MarketingDtos.CampaignDetail create(@RequestBody @Valid MarketingRequests.CampaignForm form) {
        return campaigns.create(form);
    }

    @PutMapping("/campaigns/{id}")
    public MarketingDtos.CampaignDetail update(@PathVariable @Min(1) long id,
                                               @RequestBody @Valid MarketingRequests.CampaignForm form) {
        return campaigns.update(id, form);
    }

    /** A draft may be cleared away; one that went out is kept. */
    @DeleteMapping("/campaigns/{id}")
    public void delete(@PathVariable @Min(1) long id) {
        campaigns.delete(id);
    }

    @PostMapping("/campaigns/{id}/send")
    public MarketingDtos.CampaignDetail send(@PathVariable @Min(1) long id) {
        return campaigns.send(id);
    }

    @GetMapping("/mail")
    public MarketingDtos.MailQueue mail() {
        return mail.queue();
    }

    @PostMapping("/mail/{id}/retry")
    public MarketingDtos.MailQueue retry(@PathVariable @Min(1) long id) {
        return mail.retry(id);
    }
}
