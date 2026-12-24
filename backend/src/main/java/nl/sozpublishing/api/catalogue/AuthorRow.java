package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.text.LocalizedText;

import java.util.List;

/** An author as stored, with the biography still in all its languages. */
public record AuthorRow(
        long id,
        String slug,
        String name,
        Long userId,
        Long photoFileId,
        LocalizedText bio,
        List<String> languages,
        String country,
        String website,
        boolean published,
        String sortName) {
}
