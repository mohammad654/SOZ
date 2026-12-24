package nl.sozpublishing.api.common.ratelimit;

import java.time.Duration;

/** The limits of §11, in one place so they can be read and changed together. */
public final class RateLimits {

    public static final String LOGIN_IP = "login-ip";
    public static final String LOGIN_ACCOUNT = "login-account";
    public static final String REGISTER = "register";
    public static final String FORGOT = "forgot";
    public static final String CONTACT = "contact";
    public static final String MANUSCRIPT = "manuscript";
    public static final String NEWSLETTER = "newsletter";
    public static final String ORDER = "order";
    public static final String QUOTE = "quote";
    public static final String WITHDRAWAL = "withdrawal";
    public static final String REVIEW = "review";

    public static final int LOGIN_LIMIT = 10;
    public static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    public static final int FORM_LIMIT = 5;
    public static final Duration FORM_WINDOW = Duration.ofHours(1);

    public static final int SHOP_LIMIT = 30;
    public static final Duration SHOP_WINDOW = Duration.ofHours(1);

    private RateLimits() {
    }
}
