package nl.sozpublishing.api.account;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** What a reader may change about their own account (R6.2). */
public final class AccountRequests {

    private AccountRequests() {
    }

    public record ProfileUpdate(
            // A name stays: a half-filled form may not quietly empty the account.
            @NotBlank @Size(max = 80) String firstName,
            @NotBlank @Size(max = 80) String lastName,
            @Size(max = 40) String phone,
            @Size(max = 120) String addressLine1,
            @Size(max = 120) String addressLine2,
            @Size(max = 16) String postalCode,
            @Size(max = 80) String city,
            @Size(max = 2) String country,
            @Size(max = 5) String locale) {
    }

    /** The three interests of §12. Consent is asked for, never ticked in advance. */
    public record MailChoices(
            boolean wantsBooks,
            boolean wantsEvents,
            boolean wantsOffers,
            boolean marketingConsent) {
    }

    public record ReviewSubmission(
            @NotNull UUID bookId,
            @Min(1) @Max(5) int rating,
            @Size(max = 120) String title,
            @Size(max = 4000) String body) {
    }

    /** Deleting an account asks for the password, so a borrowed screen cannot do it. */
    public record DeleteAccount(
            @NotBlank @Size(max = 200) String password,
            boolean confirmed) {
    }

    public record ChangeEmailNotice(@NotBlank @Email @Size(max = 254) String email) {
    }
}
