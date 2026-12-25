-- Phase 33: a cover is shown as a thumbnail in a list, as a middling picture in a gallery and
-- full size only when someone opens it. The three sizes are three stored files; the original
-- stays the one the gallery points at, the two others hang beside it.

ALTER TABLE book_images
    ADD COLUMN small_file_id  bigint REFERENCES stored_files (id) ON DELETE SET NULL,
    ADD COLUMN medium_file_id bigint REFERENCES stored_files (id) ON DELETE SET NULL;

-- The home page asks for the books that are reduced today, newest first.
CREATE INDEX books_sale_idx
    ON books (published_on DESC NULLS LAST, id DESC)
    WHERE status = 'PUBLISHED' AND sale_price IS NOT NULL;

-- The catalogue filters on the binding and on the price beside the language it already covers.
CREATE INDEX books_binding_idx
    ON books (binding, published_on DESC NULLS LAST)
    WHERE status IN ('PUBLISHED', 'COMING_SOON');
