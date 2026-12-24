package nl.sozpublishing.api.catalogue;

import java.util.List;

/** What the public site is told about an author (R4.3). */
public final class PublicAuthorDto {

    private PublicAuthorDto() {
    }

    public record Summary(
            String slug,
            String name,
            String photoUrl,
            String shortBio,
            int bookCount) {
    }

    public record Detail(
            String slug,
            String name,
            String photoUrl,
            String bio,
            String bioLanguage,
            List<String> languages,
            String country,
            String website,
            List<PublicBookDto.Summary> books,
            List<PublicPostDto.Summary> news,
            List<PublicPostDto.Summary> events) {
    }
}
