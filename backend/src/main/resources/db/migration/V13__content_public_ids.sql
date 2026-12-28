-- Group 5 of the public ids (§11): what the site says and sends. A page keeps its slug as the
-- address; public_id is the handle the admin screens use.

ALTER TABLE posts ADD COLUMN public_id uuid;
UPDATE posts SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE posts ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE posts ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX posts_public_id_unique ON posts (public_id);

ALTER TABLE pages ADD COLUMN public_id uuid;
UPDATE pages SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE pages ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE pages ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX pages_public_id_unique ON pages (public_id);

ALTER TABLE contact_messages ADD COLUMN public_id uuid;
UPDATE contact_messages SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE contact_messages ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE contact_messages ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX contact_messages_public_id_unique ON contact_messages (public_id);

ALTER TABLE newsletter_subscribers ADD COLUMN public_id uuid;
UPDATE newsletter_subscribers SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE newsletter_subscribers ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE newsletter_subscribers ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX newsletter_subscribers_public_id_unique ON newsletter_subscribers (public_id);

ALTER TABLE campaigns ADD COLUMN public_id uuid;
UPDATE campaigns SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE campaigns ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE campaigns ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX campaigns_public_id_unique ON campaigns (public_id);

ALTER TABLE mail_outbox ADD COLUMN public_id uuid;
UPDATE mail_outbox SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE mail_outbox ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE mail_outbox ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX mail_outbox_public_id_unique ON mail_outbox (public_id);

