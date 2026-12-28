package nl.sozpublishing.api.marketing;

import nl.sozpublishing.api.admin.AdminTexts;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.mail.MailOutbox;
import nl.sozpublishing.api.common.mail.MailTexts;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.common.text.Languages;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * A campaign goes only to the readers who said yes to that interest (R8.1). Every mail is written
 * in the reader's own language and carries a link to leave the list.
 */
@Service
public class CampaignService {

    private static final Set<String> INTERESTS = Set.of("BOOKS", "EVENTS", "OFFERS");
    private static final Set<String> STATUSES = Set.of("DRAFT", "SENT");

    private final CampaignRepository campaigns;
    private final NewsletterRepository subscribers;
    private final NewsletterService newsletter;
    private final AdminTexts texts;
    private final MailOutbox outbox;
    private final MailTexts mailTexts;
    private final Languages languages;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final PublicIds publicIds;

    public CampaignService(CampaignRepository campaigns, NewsletterRepository subscribers,
                           NewsletterService newsletter, AdminTexts texts, MailOutbox outbox,
                           MailTexts mailTexts, Languages languages, AuditService audit,
                           CurrentUser currentUser, PublicIds publicIds) {
        this.campaigns = campaigns;
        this.subscribers = subscribers;
        this.newsletter = newsletter;
        this.texts = texts;
        this.outbox = outbox;
        this.mailTexts = mailTexts;
        this.languages = languages;
        this.audit = audit;
        this.currentUser = currentUser;
        this.publicIds = publicIds;
    }

    public List<MarketingDtos.CampaignRow> campaigns(String status) {
        String wanted = status == null || status.isBlank() ? null : status;
        if (wanted != null && !STATUSES.contains(wanted)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "status", "unknown");
        }
        return campaigns.rows(wanted, texts.codes());
    }

    public MarketingDtos.CampaignDetail campaign(UUID publicId) {
        return campaignDetail(publicIds.require("campaigns", publicId));
    }

    private MarketingDtos.CampaignDetail campaignDetail(long id) {
        MarketingDtos.CampaignDetail detail = campaigns.detail(id, texts.codes())
                .orElseThrow(ApiException::notFound);
        return detail.withAudience(subscribers.audience(detail.interest()));
    }

    @Transactional
    public MarketingDtos.CampaignDetail create(MarketingRequests.CampaignForm form) {
        checkInterest(form.interest());
        long id = campaigns.insert(texts.required(form.subject(), "subject"),
                texts.required(form.body(), "body"), form.interest(), currentUser.idOrNull());
        return campaignDetail(id);
    }

    @Transactional
    public MarketingDtos.CampaignDetail update(UUID publicId, MarketingRequests.CampaignForm form) {
        checkInterest(form.interest());
        long id = publicIds.require("campaigns", publicId);
        // A campaign that is not there is a 404; one that was sent is a conflict.
        campaigns.content(id).orElseThrow(ApiException::notFound);
        int changed = campaigns.update(id, texts.required(form.subject(), "subject"),
                texts.required(form.body(), "body"), form.interest());
        if (changed == 0) {
            throw sentAlready(id);
        }
        return campaignDetail(id);
    }

    /** Only a draft is cleared away; one that went out stays, with the count it reached. */
    @Transactional
    public void delete(UUID publicId) {
        long id = publicIds.require("campaigns", publicId);
        CampaignRepository.Content content = campaigns.content(id).orElseThrow(ApiException::notFound);
        if (!"DRAFT".equals(content.status())) {
            throw sentAlready(id);
        }
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), AuditActions.CAMPAIGN_DELETED, "campaign", id, Map.of());
        if (campaigns.deleteDraft(id) == 0) {
            throw sentAlready(id);
        }
    }

    /**
     * Puts one mail per reader in the outbox. The outbox sends them after this transaction, so a
     * mail is never sent for a campaign that was not saved.
     */
    @Transactional
    public MarketingDtos.CampaignDetail send(UUID publicId) {
        long id = publicIds.require("campaigns", publicId);
        CampaignRepository.Content content = campaigns.content(id).orElseThrow(ApiException::notFound);
        if (!"DRAFT".equals(content.status())) {
            throw sentAlready(id);
        }
        List<NewsletterRepository.Recipient> readers = subscribers.recipients(content.interest());
        for (NewsletterRepository.Recipient reader : readers) {
            String language = languages.resolve(reader.locale());
            outbox.queue(reader.email(), content.subject().in(language),
                    bodyFor(content.body(), reader, language), null, language, "campaign");
        }
        if (campaigns.markSent(id, readers.size()) == 0) {
            throw sentAlready(id);
        }
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), AuditActions.CAMPAIGN_SENT, "campaign", id,
                Map.of("interest", content.interest(), "readers", readers.size()));
        return campaignDetail(id);
    }

    /** The words of the campaign, the signature, and the one click that ends the subscription. */
    private String bodyFor(LocalizedText body, NewsletterRepository.Recipient reader, String language) {
        String footer = mailTexts.word("mail.campaign.footer", language)
                .replace("{url}", newsletter.unsubscribeLink(reader.email(), language));
        return body.in(language) + "\n\n" + mailTexts.signature(language) + "\n\n" + footer;
    }

    private void checkInterest(String interest) {
        if (!INTERESTS.contains(interest)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "interest", "unknown");
        }
    }

    private ApiException sentAlready(long id) {
        return ApiException.conflict(ErrorCodes.CONFLICT, "Campaign " + id + " has already been sent");
    }
}
