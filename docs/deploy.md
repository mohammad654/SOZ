# Deploying Soz Publishing

Everything runs in four containers on one EU server: PostgreSQL, the API, the rendered site, and
Caddy in front of them. Caddy is the only one with a door to the outside.

```
internet ──443──▶ caddy ─┬─ /api/*, /sitemap.xml, /robots.txt ─▶ api  (Spring Boot, 8080)
                         └─ everything else ───────────────────▶ web  (Angular on Node, 4000)
                                                                 api ──▶ db (PostgreSQL 16, 5432)
```

Nothing but Caddy publishes a port. The database is reachable only from the API, and the uploaded
manuscripts live on a Docker volume, never under the web folder.

## What the server needs

- Linux with Docker Engine 26+ and the compose plugin, in the EU.
- A name that points at the server (`A` and `AAAA` to its addresses), so Caddy can get a
  certificate. Port 80 and 443 must be open; 80 is used for the certificate and then redirects.
- 2 GB of memory is enough for the four containers; the Angular build in the image wants 2 GB more,
  so either build on a machine with 4 GB or build the images elsewhere.
- A mailbox to send from (SMTP), and a Mollie account for payments.

## First deployment

1. Copy the folder to the server (`git clone`, or `rsync` without `node_modules` and `target`).
2. `cp .env.example .env` and fill it in. Required on a server:
   `SOZ_DOMAIN`, `SOZ_ACME_EMAIL`, `POSTGRES_PASSWORD`, `SOZ_SITE_BASE_URL` (`https://` + the name),
   `SOZ_CORS_ORIGINS` (the same address), `SOZ_OWNER_EMAIL`, `SOZ_OWNER_PASSWORD`,
   the five `SOZ_MAIL_*` values, `SOZ_PAYMENTS_PROVIDER=mollie`, `SOZ_PAYMENTS_MOLLIE_API_KEY`
   and `SOZ_PAYMENTS_WEBHOOK_URL` (`https://` + the name + `/api/v1/webhooks/payments`).
   Set `SPRING_PROFILES_ACTIVE=prod` and `SOZ_DEMO_DATA=false`. The `prod` profile refuses to start
   when a required value is missing, and it refuses the test payment gateway altogether.
   `.env` is not committed and holds the only copy of these values: keep it in a password manager.
3. `docker compose build` - this takes a few minutes the first time.
4. `docker compose up -d`
5. Watch it come up: `docker compose logs -f api`. Flyway creates the schema on an empty database
   and the first owner is made from `SOZ_OWNER_EMAIL`. Change that password after the first sign-in.
6. Open `https://<name>/nl`, one book, and `https://<name>/nl/admin`.

## Every later deployment

```bash
git pull
docker compose build
docker compose up -d
docker compose logs -f api
```

Flyway runs the new migrations at startup. The containers are replaced one by one; the database
volume and the uploads stay. Nothing in the running system is edited by hand.

Going back is going back to the previous commit and building again. A migration is never undone by
Flyway: if a release has to be withdrawn after a migration ran, put back the database backup from
just before it (below) and then build the older commit.

## Backups

`scripts/backup.sh` writes a compressed dump of the database and a tar of the uploaded files into
`./backups`, and keeps 30 days. Run it nightly from the compose folder:

```
15 2 * * *  cd /srv/soz && ./scripts/backup.sh >> /var/log/soz-backup.log 2>&1
```

Copy `backups/` off the server as well - a backup on the same disk is not a backup.

Putting one back, on an empty database:

```bash
docker compose up -d db
gunzip --stdout backups/soz-db-<stamp>.sql.gz | docker compose exec -T db psql --username=soz --dbname=soz
docker compose exec -T api tar --extract --gzip --directory=/app/var/storage < backups/soz-files-<stamp>.tar.gz
docker compose up -d
```

Try this once on a test machine before you need it. A backup nobody has restored is not a backup.

## Headers, caching and compression

Caddy sets HSTS, `X-Content-Type-Options`, `Referrer-Policy`, the two cross-origin headers and a
`Permissions-Policy` that switches off camera, microphone and position, and it removes its own
`Server` header. It compresses with zstd and gzip, and keeps files whose name carries a hash
(`main-<hash>.js`, the fonts, the images) for a year.

The content security policy is *not* in the Caddyfile. The renderer writes it per answer, with a
one-time number that Angular stamps on the scripts and styles it writes itself
(`frontend/src/server.ts`). That is the only way to allow Angular's own inline pieces without
allowing every injected one. Anything added to the site that loads from another address - a new
analytics tool, a map, a video - has to be named in that policy or the browser will refuse it.

Caddy's access log keeps the page, not the person: the visitor's address, user agent, cookies and
authorization header are dropped before the line is written. How long the log files themselves are
kept is the roll setting in the Caddyfile (five files of 20 MiB).

## Health and watching it

- `https://<name>/actuator/health` - the API says whether it and the database are up. Compose uses
  the same check and will not start the renderer before the API answers.
- `docker compose ps` - the state of the four containers.
- `docker compose logs --since 1h api` - what the API has been doing.
- The mail queue and the audit trail are in the admin, under *Mail* and *Audit*.

## What is not automated

- Certificates renew themselves; nothing to do.
- Database upgrades (16 to 17) are a dump, a new image, and a restore. Do it with a backup in hand.
- There is no staging server yet. Until there is, try a release on a laptop first.
