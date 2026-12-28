# Soz Publishing — the go-live list

What to do, in order, to put the site live, and what to do if it has to come back off.
The long version of every step is `docs/deploy.md`; this is the list you tick.

Nothing below holds a value. Every secret lives only in `.env` on the server and in the
password manager; `.env` is never committed and never pasted into a chat, a log or a ticket.

## 1. The settings (names only)

The server needs a filled `.env`, made from `.env.example`. These must be set by hand:

| Name | What it is | Where the value comes from |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | must read `prod` | this list |
| `SOZ_DOMAIN` | the name the site answers on | the registrar |
| `SOZ_ACME_EMAIL` | where Let's Encrypt writes about the certificate | Soz |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | the database account | made on the server, 24+ characters |
| `SOZ_OWNER_EMAIL`, `SOZ_OWNER_PASSWORD` | the first owner account, which makes itself once | Soz; change the password after the first sign-in |
| `SOZ_SITE_BASE_URL` | `https://` + the name | the registrar |
| `SOZ_CORS_ORIGINS` | the same address, nothing else | — |
| `SOZ_DEMO_DATA` | must read `false` | this list |
| `SOZ_MAIL_HOST`, `SOZ_MAIL_PORT`, `SOZ_MAIL_USERNAME`, `SOZ_MAIL_PASSWORD`, `SOZ_MAIL_FROM`, `SOZ_MAIL_TO` | the mailbox the site sends from and the address that gets the office mail | the mail provider |
| `SOZ_MAIL_STARTTLS`, `SOZ_MAIL_AUTH`, `SOZ_MAIL_ENABLED` | all three `true` on a server | this list |
| `SOZ_PAYMENTS_PROVIDER` | must read `mollie` | this list |
| `SOZ_PAYMENTS_MOLLIE_API_KEY` | the **live** key, which does not begin with `test_` | the Mollie dashboard |
| `SOZ_PAYMENTS_WEBHOOK_URL` | `https://` + the name + `/api/v1/webhooks/payments` | — |
| `SOZ_ANALYTICS_GA_ID` | only if Soz wants Google Analytics; empty switches it off | Soz |

The rest of `.env.example` has a sensible default and may stay as it is.

The `prod` profile refuses to start when any of this is missing or unsafe: an address that is
not `https`, the test payment gateway, a Mollie key that begins with `test_`, a missing webhook
address, demo data switched on, or `localhost` still standing in `SOZ_CORS_ORIGINS`. It names
every fault at once and never prints a value.

## 2. Before the deploy

- [ ] `main` (or the release commit) is green in GitHub Actions: build, lint and tests.
- [ ] `go-live/REPORT.md` says GO or GO WITH CONDITIONS, and every condition is met.
- [ ] Payments have been tested against Mollie's own test mode — the one thing this run did
      **not** cover. Until that is done the shop cannot take a real order.
- [ ] The name points at the server (`A` and `AAAA`), and ports 80 and 443 are open.
- [ ] `.env` is filled, is readable only by its owner (`chmod 600`), and its values are in the
      password manager.
- [ ] There is a backup of the database from before the release, off the server (step 5).
- [ ] Someone is free for the next hour who can put it back.

## 3. The deploy

```bash
cd /srv/soz
git pull
docker compose build          # a few minutes the first time
docker compose up -d
docker compose logs -f api    # Flyway runs the new migrations here
```

The first time only: Flyway creates the schema on the empty database and the first owner is
made from `SOZ_OWNER_EMAIL`. Change that password at once.

## 4. The checks after the deploy

- [ ] `docker compose ps` — all four containers up, the database healthy.
- [ ] `https://<name>/actuator/health` — `UP`. With the database away it answers `DOWN` with a
      503 within five seconds, which is what a watchdog needs.
- [ ] `https://<name>/en` loads, and the front page shows books.
- [ ] One book page, the shelf, and a search that finds something.
- [ ] Sign in as the owner, open the admin, open one order and one invoice.
- [ ] Put a book in the basket and walk to checkout — stop before paying unless payments have
      been tested.
- [ ] The contact form sends, and the mail arrives in `SOZ_MAIL_TO`.
- [ ] `docker compose logs --since 10m api` — no stack trace, and no address, token or password
      anywhere in it.
- [ ] The certificate is valid and `http://` redirects to `https://`.

## 5. Backup

`scripts/backup.sh` writes a compressed dump of the database and a tar of the uploaded files
into `./backups` and keeps 30 days. Put it in cron the day the site goes live:

```
15 2 * * *  cd /srv/soz && ./scripts/backup.sh >> /var/log/soz-backup.log 2>&1
```

- [ ] It has run once by hand and both files are there.
- [ ] `backups/` is copied off the server — a backup on the same disk is not a backup.
- [ ] Putting one back has been tried once on another machine (`docs/deploy.md`, *Backups*).

## 6. The way back

| What happened | What to do |
| --- | --- |
| The release is wrong and **no** migration ran | `git checkout <the commit before>`, `docker compose build`, `docker compose up -d`. The data stays as it is. |
| The release is wrong and a migration **did** run | Flyway never undoes one. Stop the site, put back the dump from just before the release (`docs/deploy.md`, *Backups*), then build the older commit. |
| Only one container is unwell | `docker compose logs <name>`, then `docker compose up -d --force-recreate <name>`. The volumes stay. |
| The database will not come up | The data is on the `db-data` volume and is not touched by a rebuild. Never `docker compose down -v`: that throws the volume away. |

Turn back when, within fifteen minutes of the deploy: `actuator/health` is not `UP`, the front
page or a book page does not load, signing in fails, or the log shows a stack trace on a page a
visitor can reach.

## 7. What stays by hand

- Certificates renew themselves.
- There is no staging server yet; try a release on a laptop first.
- A PostgreSQL major upgrade is a dump, a new image and a restore, with a backup in hand.
- The browser suite is not in GitHub Actions: it needs the API, the renderer and the demo data
  together. Run it before a release with `./go-live/run.sh e2e`.
