package nl.sozpublishing.api.auth;

import java.util.UUID;

/**
 * What /auth/me answers. Never a hash, a token or another person's data, and the id is the
 * account's public uuid, never the number that links the tables (§11).
 */
public record MeResponse(
        boolean signedIn,
        UUID id,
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
