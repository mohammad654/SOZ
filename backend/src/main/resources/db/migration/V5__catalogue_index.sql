-- Phase 20: the catalogue list asks for one language with status in ('PUBLISHED', 'COMING_SOON'),
-- newest first. books_language_idx covers only 'PUBLISHED', so that list read the whole table.
-- This index matches the filter and the sort of the most visited page on the site.
CREATE INDEX books_public_idx
    ON books (language, published_on DESC NULLS LAST, id DESC)
    WHERE status IN ('PUBLISHED', 'COMING_SOON');
