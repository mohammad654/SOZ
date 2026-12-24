package nl.sozpublishing.api.common.security;

/** The four roles of D-06. The client is OWNER; STAFF does the daily work and never sees finance. */
public final class Roles {

    public static final String READER = "READER";
    public static final String WRITER = "WRITER";
    public static final String STAFF = "STAFF";
    public static final String OWNER = "OWNER";

    public static final String ROLE_READER = "ROLE_READER";
    public static final String ROLE_WRITER = "ROLE_WRITER";
    public static final String ROLE_STAFF = "ROLE_STAFF";
    public static final String ROLE_OWNER = "ROLE_OWNER";

    private Roles() {
    }

    public static boolean isValid(String role) {
        return READER.equals(role) || WRITER.equals(role) || STAFF.equals(role) || OWNER.equals(role);
    }

    /** Registration can only create a reader or a writer (§11). */
    public static boolean canRegisterAs(String role) {
        return READER.equals(role) || WRITER.equals(role);
    }
}
