# Soz Publishing

The website, shop and back office of Soz Publishing — a Dutch publisher of books in Kurdish, Arabic
and Dutch. *Lezen. Beleven. Verbinden.*

One application with a public site and catalogue, a shop with quote-before-order, a reader portal,
a writer portal, an admin area and a finance module.

**Status: English is the active language. Other languages exist but are on hold.**

## Stack

Angular 22.3 (standalone, signals, SSR) with Tailwind CSS 4 and Transloco on the front;
Spring Boot 4.2 on Java 21 with Maven, PostgreSQL 16+, Flyway and `JdbcClient` on the back.
Spring Security with server-side sessions, Mollie behind a `PaymentGateway` interface,
PDFBox for watermarked previews, mail through an outbox table.
Deployment is Docker Compose: Caddy, Angular SSR, API, PostgreSQL.

## What you need

JDK 21, Maven 3.9+, Node 22.22+ or 24, PostgreSQL 16 or newer. Docker is optional locally.

## Starting it locally

1. Create the database (choose your own password):

   ```sql
   CREATE USER soz WITH PASSWORD '<your-local-password>';
   CREATE DATABASE soz OWNER soz ENCODING 'UTF8' TEMPLATE template0;
   ```

   On a machine without PostgreSQL, and without root, `./scripts/localdb.sh start` does all of
   this: it runs a PostgreSQL 16 of its own inside `.localdb/`, on the port of `SOZ_DB_URL`, and
   makes the user and the database the first time. `stop`, `status` and `psql` do what they say.
   The script's own comment says how to unpack PostgreSQL there in two commands. It is for
   development only; production runs the PostgreSQL of `docker-compose.yml`.

2. Copy `.env.example` to `.env` and fill in the values. At least `SOZ_DB_PASSWORD`,
   `SOZ_OWNER_EMAIL` and `SOZ_OWNER_PASSWORD`.

   Only `docker compose` reads `.env` by itself. For local work `./scripts/dev.sh` reads it and
   puts the values in the environment, so the two ways of starting use the same file.

3. Backend, on `SOZ_API_PORT` (8080 by default):

   ```bash
   ./scripts/dev.sh api
   ```

   Flyway creates the schema on the first start. With `SOZ_DEMO_DATA=true` the demo books,
   authors, projects and sign-ins are loaded as well.

   If something else on the machine already has 8080, set `SOZ_API_PORT` and `SOZ_API_ORIGIN`
   in `.env` to the same other port; the dev server reads `SOZ_API_ORIGIN` for its proxy.

4. Frontend, on port 4200:

   ```bash
   cd frontend && npm ci && cd ..
   ./scripts/dev.sh web
   ```

   Open <http://localhost:4200>.

   `mvn spring-boot:run` and `npm start` also work on their own, but then every variable has to
   be exported by hand first.

Building: `mvn -q -DskipTests package` in `backend`, `npm run build` in `frontend`.

## Environment variables

Names only; the values live in `.env`, which is never committed. See `.env.example` for the
full list with comments.

- Database: `SOZ_DB_URL`, `SOZ_DB_USERNAME`, `SOZ_DB_PASSWORD`, `POSTGRES_USER`,
  `POSTGRES_PASSWORD`
- Application: `SPRING_PROFILES_ACTIVE`, `SOZ_API_PORT`, `SOZ_API_ORIGIN`, `SOZ_SITE_BASE_URL`,
  `SOZ_CORS_ORIGINS`, `SOZ_COOKIE_SECURE`, `SOZ_DEMO_DATA`
- First owner: `SOZ_OWNER_EMAIL`, `SOZ_OWNER_PASSWORD`
- Mail: `SOZ_MAIL_ENABLED`, `SOZ_MAIL_HOST`, `SOZ_MAIL_PORT`, `SOZ_MAIL_USERNAME`,
  `SOZ_MAIL_PASSWORD`, `SOZ_MAIL_AUTH`, `SOZ_MAIL_STARTTLS`, `SOZ_MAIL_FROM`, `SOZ_MAIL_TO`
- Payments: `SOZ_PAYMENTS_PROVIDER`, `SOZ_PAYMENTS_MOLLIE_API_KEY`, `SOZ_PAYMENTS_METHODS`,
  `SOZ_PAYMENTS_WEBHOOK_URL`
- Shop: `SOZ_SHOP_FREE_SHIPPING_FROM`, `SOZ_SHOP_QUOTE_VALID_DAYS`,
  `SOZ_SHOP_PAYMENT_TIMEOUT_MINUTES`
- Storage and retention: `SOZ_STORAGE_DIR`, `SOZ_STORAGE_MAX_BYTES`, `SOZ_RETENTION_TOKEN_DAYS`,
  `SOZ_RETENTION_UNPAID_ORDER_DAYS`, `SOZ_RETENTION_DECLINED_MANUSCRIPT_DAYS`
- Hosting and analytics: `SOZ_DOMAIN`, `SOZ_ACME_EMAIL`, `SOZ_ANALYTICS_GA_ID`

Locally `SOZ_MAIL_ENABLED=false` writes every message to the `mail_outbox` table instead of
sending it, and `SOZ_PAYMENTS_PROVIDER=test` uses the built-in test gateway. Neither can be
switched on in production.

## Where to find things

| Path | What it holds |
| --- | --- |
| `backend/` | Spring Boot API, Flyway migrations, demo data |
| `frontend/` | Angular app with SSR, translations in `public/i18n/` |
| `SOZ-INSTRUCTIONS.md` | The build instructions, and the progress log in §16 |
| `CLAUDE.md` | Working rules, guardrails and the stack |
| `graphify-out/` | The code graph: start at `GRAPH_REPORT.md` |
| `docs/` | `deploy.md`, `data-inventory.md`, the client's brief and the logo |
| `scripts/` | `dev.sh` to start it locally, `backup.sh` to back it up |
| `docker-compose.yml`, `Caddyfile` | The whole stack for deployment |

Demo sign-ins exist only with `SOZ_DEMO_DATA=true`; the addresses and passwords are in
`backend/src/main/resources/db/demo/demo-data.sql`.

## Demo catalogue (60 books)

`soz-demo-books/` holds 60 **fictional** books with 180 pictures. Every title, writer, ISBN,
price, stock figure, rating and cover in it is invented and no copy of it may be sold. Switch it
off (`SOZ_DEMO_DATA=false`) or replace it with the real catalogue before go-live; the demo ISBNs
in particular must never reach a shop or a library.

`DemoBookImporter` reads `soz-demo-books/books.json` at startup when `soz.demo-data` is true, and
only then. It writes `SOZ-DEMO-001` to `SOZ-DEMO-060`, each marked `is_demo_data`, and leaves
every other book alone.

- Run it again: start the API with the switch on — `SOZ_DEMO_DATA=true ./scripts/dev.sh api`.
  It matches on `sku` and updates what is already there, copies no picture twice, and does not
  touch the stock of a book that is already in the catalogue, so an order is never undone.
- Another folder: `SOZ_DEMO_BOOKS_DIR`, relative to `backend/` (`../soz-demo-books` by default).
- All sixty are read and checked before the first one is written. One unusable book stops the
  import with a message naming its `sku` and the field, and nothing is saved at all.
- Each book gets three pictures, in gallery order: the front cover, the book as it is printed,
  and the back cover. Beside every picture a 400 px and an 800 px version is written for the
  lists and the gallery; a picture that is already that narrow keeps only its own size.
- Nothing in `soz-demo-books/` is ever written to; the importer only reads it.

Removing only these 60 books, with the API stopped:

```sql
DELETE FROM books WHERE sku LIKE 'SOZ-DEMO-%';
DELETE FROM authors a WHERE a.is_demo_data
  AND NOT EXISTS (SELECT 1 FROM book_authors ba WHERE ba.author_id = a.id);
DELETE FROM stored_files WHERE storage_name LIKE 'demo-books/%';  -- all three sizes
```

Then remove the pictures from the disk: `rm -rf backend/var/storage/demo-books`
(or `$SOZ_STORAGE_DIR/demo-books`). A demo book that has been ordered is kept by the order it is
on; empty those orders first, or leave the book.

## Ownership

The client owns everything: the domain, the hosting, the files, the data and the full
administration rights. The client is super-administrator (`OWNER`).
