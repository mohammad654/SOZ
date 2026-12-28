-- Group 6 of the public ids (§11): the shop's own records and the audit log. For payments only
-- the id changes here; testing payments stays out of scope for this run.

ALTER TABLE stock_movements ADD COLUMN public_id uuid;
UPDATE stock_movements SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE stock_movements ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE stock_movements ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX stock_movements_public_id_unique ON stock_movements (public_id);

ALTER TABLE discount_codes ADD COLUMN public_id uuid;
UPDATE discount_codes SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE discount_codes ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE discount_codes ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX discount_codes_public_id_unique ON discount_codes (public_id);

ALTER TABLE shipping_rates ADD COLUMN public_id uuid;
UPDATE shipping_rates SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE shipping_rates ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE shipping_rates ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX shipping_rates_public_id_unique ON shipping_rates (public_id);

ALTER TABLE withdrawals ADD COLUMN public_id uuid;
UPDATE withdrawals SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE withdrawals ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE withdrawals ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX withdrawals_public_id_unique ON withdrawals (public_id);

ALTER TABLE payments ADD COLUMN public_id uuid;
UPDATE payments SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE payments ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE payments ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX payments_public_id_unique ON payments (public_id);

ALTER TABLE audit_log ADD COLUMN public_id uuid;
UPDATE audit_log SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE audit_log ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE audit_log ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX audit_log_public_id_unique ON audit_log (public_id);

