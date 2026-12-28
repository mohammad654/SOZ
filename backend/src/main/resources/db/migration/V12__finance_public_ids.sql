-- Group 4 of the public ids (§11): the money. Invoice numbers stay as they are, printed for
-- people and without gaps; they are never used alone to open a record. public_id is the handle.

ALTER TABLE agreements ADD COLUMN public_id uuid;
UPDATE agreements SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE agreements ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE agreements ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX agreements_public_id_unique ON agreements (public_id);

ALTER TABLE costs ADD COLUMN public_id uuid;
UPDATE costs SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE costs ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE costs ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX costs_public_id_unique ON costs (public_id);

ALTER TABLE sales ADD COLUMN public_id uuid;
UPDATE sales SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE sales ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE sales ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX sales_public_id_unique ON sales (public_id);

ALTER TABLE royalty_payouts ADD COLUMN public_id uuid;
UPDATE royalty_payouts SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE royalty_payouts ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE royalty_payouts ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX royalty_payouts_public_id_unique ON royalty_payouts (public_id);

ALTER TABLE invoices ADD COLUMN public_id uuid;
UPDATE invoices SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE invoices ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE invoices ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX invoices_public_id_unique ON invoices (public_id);

ALTER TABLE invoice_lines ADD COLUMN public_id uuid;
UPDATE invoice_lines SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE invoice_lines ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE invoice_lines ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX invoice_lines_public_id_unique ON invoice_lines (public_id);

