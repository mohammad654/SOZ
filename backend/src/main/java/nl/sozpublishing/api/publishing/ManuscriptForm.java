package nl.sozpublishing.api.publishing;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** The manuscript form of R4.4. The file itself comes as a separate part of the request. */
public record ManuscriptForm(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Email @Size(max = 254) String email,
        @Size(max = 40) String phone,
        @Size(max = 5) String language,
        @Size(max = 10) String bookLanguage,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 80) String genre,
        @Size(max = 4000) String summary,
        boolean consent,
        @Size(max = 0, message = "invalid") String website) {
}
