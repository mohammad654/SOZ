-- Group 1 of the public ids (§11): the people and the one-time links. Every row gets a random
-- uuid of its own, like V8 did for orders. The bigint id stays the primary key and every
-- foreign key inside the database; the public id is the only one that ever leaves the server.
-- A one-time link keeps its own secret, which is longer than a uuid; public_id only names the row.

ALTER TABLE users ADD COLUMN public_id uuid;
UPDATE users SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE users ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX users_public_id_unique ON users (public_id);

ALTER TABLE authors ADD COLUMN public_id uuid;
UPDATE authors SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE authors ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE authors ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX authors_public_id_unique ON authors (public_id);

ALTER TABLE user_tokens ADD COLUMN public_id uuid;
UPDATE user_tokens SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE user_tokens ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE user_tokens ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX user_tokens_public_id_unique ON user_tokens (public_id);

