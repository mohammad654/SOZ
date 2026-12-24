package nl.sozpublishing.api.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * What the browser may send. Anything else in the body is ignored: a request can never set a
 * role, an id or a status.
 */
public final class AuthRequests {

    private AuthRequests() {
    }

    public record Register(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 10, max = 72) String password,
            @Size(max = 100) String firstName,
            @Size(max = 100) String lastName,
            @Pattern(regexp = "READER|WRITER", message = "invalid") String role,
            @Size(max = 5) String language,
            boolean acceptedTerms,
            // Spam: a field a person never sees and never fills in.
            @Size(max = 0, message = "invalid") String website,
            Long formOpenedAt) {
    }

    public record Login(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 72) String password) {
    }

    public record Verify(@NotBlank @Size(max = 200) String token) {
    }

    public record Forgot(
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 5) String language,
            @Size(max = 0, message = "invalid") String website) {
    }

    public record Reset(
            @NotBlank @Size(max = 200) String token,
            @NotBlank @Size(min = 10, max = 72) String password) {
    }

    public record ChangePassword(
            @NotBlank @Size(max = 72) String currentPassword,
            @NotBlank @Size(min = 10, max = 72) String newPassword) {
    }
}
