-- The books of account must still be right years later (§9). Six foreign keys said ON DELETE
-- CASCADE, so removing a book or an author would have taken their sales, agreements, costs,
-- payouts and stock history with them. The admin screens already refuse such a delete
-- (AdminCatalogueService.deleteBook and .deleteAuthor ask bookInUse and authorInUse first), but
-- the rule belongs in the database as well: a query written later, or a hand on a console, must
-- run into the same wall.
--
-- Two cascades stay on purpose:
--   invoice_lines -> invoices: the lines are the invoice itself, not history of their own.
--   payments -> orders: an order that was never paid is cleared away by RetentionJob after
--   soz.retention.unpaid-order-days, and an attempt to pay an order that never became one is
--   not a record worth keeping.

ALTER TABLE agreements DROP CONSTRAINT agreements_author_id_fkey;
ALTER TABLE agreements ADD CONSTRAINT agreements_author_id_fkey
    FOREIGN KEY (author_id) REFERENCES authors (id) ON DELETE RESTRICT;

ALTER TABLE agreements DROP CONSTRAINT agreements_book_id_fkey;
ALTER TABLE agreements ADD CONSTRAINT agreements_book_id_fkey
    FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT;

ALTER TABLE costs DROP CONSTRAINT costs_book_id_fkey;
ALTER TABLE costs ADD CONSTRAINT costs_book_id_fkey
    FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT;

ALTER TABLE royalty_payouts DROP CONSTRAINT royalty_payouts_author_id_fkey;
ALTER TABLE royalty_payouts ADD CONSTRAINT royalty_payouts_author_id_fkey
    FOREIGN KEY (author_id) REFERENCES authors (id) ON DELETE RESTRICT;

ALTER TABLE sales DROP CONSTRAINT sales_book_id_fkey;
ALTER TABLE sales ADD CONSTRAINT sales_book_id_fkey
    FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT;

ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_book_id_fkey;
ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_book_id_fkey
    FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE RESTRICT;
