-- An order must not be findable by counting up from someone else's, so every order and every
-- order line carries a random id of its own (UUID version 4, which holds no time and no counter).
-- The bigint id stays the primary key and every foreign key inside the database; the public id is
-- the only one that ever leaves it (§11).
ALTER TABLE orders ADD COLUMN public_id uuid;
UPDATE orders SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE orders ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE orders ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX orders_public_id_unique ON orders (public_id);

ALTER TABLE order_items ADD COLUMN public_id uuid;
UPDATE order_items SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE order_items ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE order_items ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX order_items_public_id_unique ON order_items (public_id);
