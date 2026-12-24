# Soz Publishing

The website, shop and back office of Soz Publishing — a Dutch publisher of books in Kurdish, Arabic
and Dutch. *Lezen. Beleven. Verbinden.*

One application in four languages (Nederlands, Kurdî, العربية, English) with a public site and
catalogue, a shop with quote-before-order, a reader portal, a writer portal, an admin area and a
finance module.

## What is in this repository

| Path | What it holds |
| --- | --- |
| `SOZ-INSTRUCTIONS.md` | The build instructions, and the progress log in §16 |
| `SOZ-INSTRUCTIONS.pdf` | The same instructions, the authoritative original |
| `CLAUDE.md` | Short version of the working rules, guardrails and stack |
| `backend/` | Spring Boot 4.2 API, Java 21, Flyway migrations, demo data |
| `frontend/` | Angular 22 with SSR, Tailwind CSS 4, Transloco |
| `docs/` | `deploy.md`, `data-inventory.md`, the client's brief and the logo |
| `scripts/` | Backup and restore |
| `docker-compose.yml`, `Caddyfile` | The whole stack: Caddy, SSR, API, PostgreSQL |

## What you need

JDK 21, Maven 3.9+, Node 22.22+ or 24, PostgreSQL 16 or newer. Docker is optional for local work
and used for deployment.

## Starting it locally

1. Create the database:

   ```sql
   CREATE USER soz WITH PASSWORD 'soz-local-only';
   CREATE DATABASE soz OWNER soz ENCODING 'UTF8' TEMPLATE template0;
   ```

2. Copy `.env.example` to `.env` and fill in the values you need. At least `SOZ_DB_PASSWORD`,
   `SOZ_OWNER_EMAIL` and `SOZ_OWNER_PASSWORD`.

3. Backend (port 8080):

   ```bash
   cd backend
   mvn spring-boot:run
   ```

   Flyway creates the schema on the first start. With `SOZ_DEMO_DATA=true` the demo books, authors,
   projects and sign-ins are loaded as well.

4. Frontend (port 4200):

   ```bash
   cd frontend
   npm ci
   npm start
   ```

   Open <http://localhost:4200>. It redirects to the language of your browser, or to `/nl`.

## Demo sign-ins

Only with `SOZ_DEMO_DATA=true`. They do not exist in production.

| Role | Email | Password |
| --- | --- | --- |
| Reader | `lezer@demo.sozpublishing.nl` | `demo-reader-2026` |
| Writer | `schrijver@demo.sozpublishing.nl` | `demo-writer-2026` |
| Staff | `redactie@demo.sozpublishing.nl` | `demo-staff-2026` |
| Owner | `eigenaar@demo.sozpublishing.nl` | `demo-owner-2026` |

These are demo passwords for a local database with invented data. The real first owner comes from
`SOZ_OWNER_EMAIL` and `SOZ_OWNER_PASSWORD`.

## Mail on your laptop

With `SOZ_MAIL_ENABLED=false` (the default outside production) nothing is ever sent. Every message
is written to the `mail_outbox` table and the log names only the address and the template, because
a confirmation or reset mail carries a one-time link and a link in a log file is a secret in a log
file. To open such a link locally, read the text from the table:

```sql
SELECT to_address, subject, body_text FROM mail_outbox ORDER BY id DESC LIMIT 1;
```

## Payments

Locally `SOZ_PAYMENTS_PROVIDER=test` uses the built-in test gateway, which has its own page with
"paid", "failed" and "cancelled". It cannot be switched on in production. Mollie needs a key that
starts with `test_` for testing, and the real key only on the server.

## Building

```bash
cd backend  && mvn -q -DskipTests package
cd frontend && npm run build
```

## Deploying

See [`docs/deploy.md`](docs/deploy.md). In short: `docker compose up -d --build` on an EU server, with
Caddy terminating HTTPS. When the domain moves, change only the A and AAAA records and leave the MX
records alone, or `info@sozpublishing.nl` stops working.

## Licence and ownership

The client owns everything: the domain, the hosting, the files, the data and the full administration
rights. The client is super-administrator (`OWNER`).
