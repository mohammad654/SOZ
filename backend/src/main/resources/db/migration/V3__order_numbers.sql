-- Order numbers are taken from a sequence, so two orders placed in the same second can never
-- get the same number. Gaps are allowed here: a failed order keeps its number out of the shop.
-- Invoice numbers are the ones that must run without gaps, and they are counted per year in
-- their own table (§9.8).
CREATE SEQUENCE order_number_seq START WITH 1 INCREMENT BY 1;
