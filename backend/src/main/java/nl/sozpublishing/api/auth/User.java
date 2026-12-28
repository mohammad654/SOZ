package nl.sozpublishing.api.auth;

import java.time.Instant;
import java.util.UUID;

/**
 * An account. The password hash never leaves this package and is never returned by the API.
 * {@code id} links the tables inside the database; {@code publicId} is the only id the outside
 * ever sees (§11).
 */
public record User(
        long id,
        UUID publicId,
        String email,
        String passwordHash,
        String role,
        boolean enabled,
        Instant emailVerifiedAt,
        String locale,
        String firstName,
        String lastName,
        String phone,
        String addressLine1,
        String addressLine2,
        String postalCode,
        String city,
        String country,
        Instant marketingConsentAt,
        Instant anonymisedAt,
        Instant createdAt) {

    public boolean isVerified() {
        return emailVerifiedAt != null;
    }

    public String displayName() {
        String first = firstName == null ? "" : firstName.trim();
        String last = lastName == null ? "" : lastName.trim();
        String both = (first + " " + last).trim();
        return both.isEmpty() ? email : both;
    }
}
