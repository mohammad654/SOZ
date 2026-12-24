package nl.sozpublishing.api.auth;

/** What /auth/me answers. Never a hash, a token or another person's data. */
public record MeResponse(
        boolean signedIn,
        Long id,
        String email,
        String role,
        String locale,
        String firstName,
        String lastName,
        boolean emailVerified,
        boolean hasAuthorProfile) {

    public static MeResponse anonymous() {
        return new MeResponse(false, null, null, null, null, null, null, false, false);
    }
}
