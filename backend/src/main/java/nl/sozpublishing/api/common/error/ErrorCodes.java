package nl.sozpublishing.api.common.error;

/**
 * Stable error codes. The browser translates the code; the message in the response is only for the
 * log and for a developer. Never add a value that leaks data about another account.
 */
public final class ErrorCodes {

    public static final String VALIDATION_FAILED = "validation.failed";
    public static final String NOT_FOUND = "not.found";
    public static final String NOT_AUTHENTICATED = "auth.required";
    public static final String FORBIDDEN = "auth.forbidden";
    public static final String CREDENTIALS_INVALID = "auth.credentials.invalid";
    public static final String ACCOUNT_DISABLED = "auth.account.disabled";
    public static final String EMAIL_NOT_VERIFIED = "auth.email.unverified";
    public static final String EMAIL_IN_USE = "auth.email.in.use";
    public static final String TOKEN_INVALID = "auth.token.invalid";
    public static final String PASSWORD_WEAK = "auth.password.weak";
    public static final String LAST_OWNER = "auth.last.owner";
    public static final String RATE_LIMITED = "rate.limited";
    public static final String CSRF_INVALID = "csrf.invalid";
    public static final String CONFLICT = "conflict";
    /** A record is still used by other records, so it is kept. */
    public static final String IN_USE = "admin.in.use";
    public static final String OUT_OF_STOCK = "shop.out.of.stock";
    public static final String QUOTE_EXPIRED = "shop.quote.expired";
    public static final String ORDER_STATE_INVALID = "shop.order.state.invalid";
    public static final String DISCOUNT_INVALID = "shop.discount.invalid";
    public static final String PAYMENT_FAILED = "shop.payment.failed";
    public static final String SHIPPING_UNAVAILABLE = "shop.shipping.unavailable";
    public static final String SHIPPING_TOO_HEAVY = "shop.shipping.too.heavy";
    public static final String FILE_TYPE_INVALID = "file.type.invalid";
    public static final String FILE_TOO_LARGE = "file.too.large";
    public static final String UPLOAD_FAILED = "file.upload.failed";
    public static final String PROJECT_STATE_INVALID = "project.state.invalid";
    public static final String AGREEMENT_OVERLAP = "finance.agreement.overlap";
    public static final String AGREEMENT_NOT_STARTED = "finance.agreement.notStarted";
    public static final String INVOICE_SENT = "finance.invoice.sent";
    public static final String INTERNAL = "internal.error";

    private ErrorCodes() {
    }
}
