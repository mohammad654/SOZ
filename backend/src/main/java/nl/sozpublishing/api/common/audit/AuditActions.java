package nl.sozpublishing.api.common.audit;

/** The names used in the audit log, so a search finds them all. */
public final class AuditActions {

    public static final String SIGN_IN = "auth.sign-in";
    public static final String SIGN_IN_FAILED = "auth.sign-in.failed";
    public static final String SIGN_OUT = "auth.sign-out";
    public static final String PASSWORD_CHANGED = "auth.password.changed";
    public static final String PASSWORD_RESET = "auth.password.reset";
    public static final String ACCOUNT_CREATED = "account.created";
    public static final String ACCOUNT_DELETED = "account.deleted";
    public static final String ACCOUNT_EXPORTED = "account.exported";
    public static final String ROLE_CHANGED = "user.role.changed";
    public static final String USER_BLOCKED = "user.blocked";
    public static final String BOOK_SAVED = "catalogue.book.saved";
    public static final String BOOK_DELETED = "catalogue.book.deleted";
    public static final String AUTHOR_DELETED = "catalogue.author.deleted";
    public static final String GENRE_DELETED = "catalogue.genre.deleted";
    public static final String STOCK_MOVED = "catalogue.stock.moved";
    public static final String ORDER_STATUS = "shop.order.status";
    public static final String ORDER_REFUNDED = "shop.order.refunded";
    public static final String ORDER_DELETED = "shop.order.deleted";
    public static final String PAYMENT_UPDATED = "shop.payment.updated";
    public static final String WITHDRAWAL = "shop.withdrawal";
    public static final String PROJECT_PHASE = "publishing.project.phase";
    public static final String PROJECT_DELETED = "publishing.project.deleted";
    public static final String MANUSCRIPT_DELETED = "publishing.manuscript.deleted";
    public static final String DOCUMENT_DELETED = "publishing.document.deleted";
    public static final String PRINT_OVERRIDE = "publishing.print.override";
    public static final String REVIEW_DECIDED = "content.review.decided";
    public static final String REVIEW_DELETED = "content.review.deleted";
    public static final String MESSAGE_DELETED = "content.message.deleted";
    public static final String POST_DELETED = "content.post.deleted";
    public static final String CAMPAIGN_DELETED = "marketing.campaign.deleted";
    public static final String DISCOUNT_DELETED = "shop.discount.deleted";
    public static final String CAMPAIGN_SENT = "marketing.campaign.sent";
    public static final String MAIL_RETRIED = "mail.retried";
    public static final String AGREEMENT_SAVED = "finance.agreement.saved";
    public static final String COST_SAVED = "finance.cost.saved";
    public static final String SALE_ENTERED = "finance.sale.entered";
    public static final String PAYOUT_SAVED = "finance.payout.saved";
    public static final String INVOICE_ISSUED = "finance.invoice.issued";
    public static final String INVOICE_CREDITED = "finance.invoice.credited";
    public static final String EXPORT_DOWNLOADED = "finance.export";

    private AuditActions() {
    }
}
