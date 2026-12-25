-- Phase 31: the catalogue carries the facts a book page shows and a shop needs, and a book
-- holds more than one picture. The demo import of soz-demo-books/books.json needs a key of its
-- own (sku) and a mark (is_demo_data) so those 60 titles can be found and removed again.

ALTER TABLE books
    ADD COLUMN sku                 text,
    ADD COLUMN is_demo_data        boolean       NOT NULL DEFAULT false,
    ADD COLUMN is_new              boolean       NOT NULL DEFAULT false,
    ADD COLUMN title_latin         text,
    ADD COLUMN publisher           text,
    ADD COLUMN edition             text,
    ADD COLUMN age_group           text,
    ADD COLUMN rtl                 boolean       NOT NULL DEFAULT false,
    ADD COLUMN tags                text[]        NOT NULL DEFAULT '{}',
    ADD COLUMN width_mm            int,
    ADD COLUMN height_mm           int,
    ADD COLUMN spine_mm            int,
    ADD COLUMN shipping_info       text,
    ADD COLUMN cover_alt_text      text,
    ADD COLUMN isbn_is_demo        boolean       NOT NULL DEFAULT false,
    -- Demo figures only. They are never made from the reviews table and never make reviews.
    ADD COLUMN demo_rating         numeric(2,1),
    ADD COLUMN demo_reviews_count  int,
    ADD CONSTRAINT books_width_check CHECK (width_mm IS NULL OR width_mm > 0),
    ADD CONSTRAINT books_height_check CHECK (height_mm IS NULL OR height_mm > 0),
    ADD CONSTRAINT books_spine_check CHECK (spine_mm IS NULL OR spine_mm > 0),
    ADD CONSTRAINT books_demo_rating_check CHECK (demo_rating IS NULL OR (demo_rating >= 0 AND demo_rating <= 5)),
    ADD CONSTRAINT books_demo_reviews_check CHECK (demo_reviews_count IS NULL OR demo_reviews_count >= 0);

CREATE UNIQUE INDEX books_sku_unique ON books (sku) WHERE sku IS NOT NULL;
CREATE INDEX books_new_idx ON books (is_new, published_on DESC NULLS LAST) WHERE status = 'PUBLISHED';

ALTER TABLE authors
    ADD COLUMN name_latin   text,
    ADD COLUMN is_demo_data boolean NOT NULL DEFAULT false;

-- The gallery of a book: front cover, back cover and mockup, each one stored file.
CREATE TABLE book_images (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id    bigint      NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    kind       text        NOT NULL,
    file_id    bigint      NOT NULL REFERENCES stored_files (id) ON DELETE CASCADE,
    alt_text   text,
    sort_order int         NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT book_images_kind_check CHECK (kind IN ('FRONT_COVER', 'BACK_COVER', 'MOCKUP'))
);
CREATE UNIQUE INDEX book_images_unique ON book_images (book_id, kind);
CREATE INDEX book_images_book_idx ON book_images (book_id, sort_order);

-- Two shelves the reference data of V2 does not have yet; the demo catalogue uses both.
INSERT INTO genres (slug, name, sort_order) VALUES
('filosofie', '{"nl":"Filosofie","ku":"Felsefe","ar":"فلسفة","en":"Philosophy"}', 110),
('interviews', '{"nl":"Interviews en cultuur","ku":"Hevpeyvîn û çand","ar":"مقابلات وثقافة","en":"Interviews and culture"}', 120);
