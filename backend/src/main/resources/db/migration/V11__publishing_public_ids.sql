-- Group 3 of the public ids (§11): publishing. A project, its history, a manuscript, a document
-- and a notification are all private to one writer, so none of them may be findable by counting.

ALTER TABLE projects ADD COLUMN public_id uuid;
UPDATE projects SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE projects ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE projects ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX projects_public_id_unique ON projects (public_id);

ALTER TABLE project_events ADD COLUMN public_id uuid;
UPDATE project_events SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE project_events ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE project_events ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX project_events_public_id_unique ON project_events (public_id);

ALTER TABLE manuscripts ADD COLUMN public_id uuid;
UPDATE manuscripts SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE manuscripts ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE manuscripts ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX manuscripts_public_id_unique ON manuscripts (public_id);

ALTER TABLE documents ADD COLUMN public_id uuid;
UPDATE documents SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE documents ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE documents ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX documents_public_id_unique ON documents (public_id);

ALTER TABLE notifications ADD COLUMN public_id uuid;
UPDATE notifications SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE notifications ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE notifications ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX notifications_public_id_unique ON notifications (public_id);

