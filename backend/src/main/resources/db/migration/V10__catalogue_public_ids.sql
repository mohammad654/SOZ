-- Group 2 of the public ids (§11): the catalogue. Books keep their slug as the address people
-- read; public_id is what an api answer carries. stored_files gets one so a file link never
-- counts up from someone else's file.

ALTER TABLE books ADD COLUMN public_id uuid;
UPDATE books SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE books ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE books ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX books_public_id_unique ON books (public_id);

ALTER TABLE book_images ADD COLUMN public_id uuid;
UPDATE book_images SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE book_images ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE book_images ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX book_images_public_id_unique ON book_images (public_id);

ALTER TABLE book_preview_pages ADD COLUMN public_id uuid;
UPDATE book_preview_pages SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE book_preview_pages ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE book_preview_pages ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX book_preview_pages_public_id_unique ON book_preview_pages (public_id);

ALTER TABLE genres ADD COLUMN public_id uuid;
UPDATE genres SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE genres ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE genres ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX genres_public_id_unique ON genres (public_id);

ALTER TABLE stored_files ADD COLUMN public_id uuid;
UPDATE stored_files SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE stored_files ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE stored_files ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX stored_files_public_id_unique ON stored_files (public_id);

ALTER TABLE reviews ADD COLUMN public_id uuid;
UPDATE reviews SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE reviews ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE reviews ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX reviews_public_id_unique ON reviews (public_id);

