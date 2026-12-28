# Soz go-live — state

The memory between sessions. Kept under 150 lines. Start a session with `/clear`, then
`/soz-go-live` (or "Read GO-LIVE.md and do the next phase").

Branch `go-live`, from tag `pre-go-live` (3d199c9 on `soz/build`). Last session: 2026-12-28.

## Phases

| # | Phase | Status | Proof |
| --- | --- | --- | --- |
| 1 | prepare | done | `mvn verify` green, 5 tests; COVERAGE.md has 178 endpoints + 76 routes |
| 2 | ids | done | 12 tests green: every table has a filled unique `public_id`, no GET answer, export or mail link holds a number, and `1`/`2`/another writer's uuid/rubbish in every `{id}` address is refused |
| 3 | login | done | 28 tests green: registering, confirming, signing in and out, forgetting and changing a password, the rate limit, the cookies, the CSRF token and the one-use links |
| 4 | email | done | 5 tests green: all 20 English mails that no payment makes were triggered and read, a real send over a test mail server, five failed tries with the admin screen and a new try, and no extra recipient or live html from a form |
| 5 | security | done | 11 tests green: the whole access table (674 calls), another person's records, nasty input in every search (936 calls), uploads and private files, the headers, errors and the actuator, and the export, erasure and written periods |
| 6 | database | done | 18 tests green: every migration on a copy of the working database with rows, the rules of the schema, two people at the same moment, a delete that keeps the books of account, midnight and the turn of a month, and the §9.6 sums to the cent |
| 7 | api | done | 8 tests green: every endpoint that makes, changes, finds or removes something, each with a good case, a wrong form and an id that names nothing; and every refusal in the one shape with a code the English file can say |
| 8 | angular | done | build and lint clean with no warning, no `any`, no innerHTML, the guards match §11, every model is the picture of a record, no key missing or unused, and a server-rendered English page is really English |
| 9 | flows | done | 37 Playwright tests green in Chromium against the built site, every one failing on a console error, a failed request or a 5xx: guest, account, reader, writer, staff, owner and a day's wear (refresh, back, double click, session gone, wrong role, API down) |
| 10 | layout | done | a script opened all 75 routes at 360/768/1024/1440 (and 640/1280 where a table turns): 382 page/width pairs, 0 faults — no sideways scrolling, nothing cut off, no broken picture, no target under 24, no link under 4.5:1. axe (WCAG 2.2 AA) quiet on 13 page types, keyboard, dialog and 200% as well: 22 green. The 11 other admin lists measure the same as the orders page. 12 findings, 11 fixed |
| 11 | speed | done | measured on the built site behind the proxy, on a Pixel 5 with a four times slower processor and a slow 4G line, three cold loads per page, middle run. Before and after below; the whole browser suite green after every change |
| 12 | clean | done | knip, a key check, a style-class check and a search over every Java type, method and file: 4 findings. One real one (the admin's order lines still carried the database's own book number), eight dead methods, five dead style rules. The whole suite once: 8 unit + 87 backend tests, 59 browser tests, lint and build quiet |
| 13 | release | done | the log says what went wrong without an address, a token or a password; `/actuator/health` answers `DOWN` 503 in 5 s with the database stopped, where it took 30 s before; a GitHub Actions file builds, lints and tests on every push, with no deploy step and no secret, proved locally in its own shape (8 + 87 green without the demo books); the prod profile refuses an http address, the test gateway, a `test_` key, a missing webhook, demo data and a localhost origin, all named at once. `go-live/CHECKLIST.md` is the list to tick |
| 14 | verdict | done | **GO WITH CONDITIONS**, `go-live/REPORT.md`. The branch was cloned into an empty folder and built, linted, knip-checked and tested from nothing: 8 + 87 backend tests and 59 browser tests green. The five most important security tests repeated by hand, each one blocked. One real fault found in this phase (a writer who asked for changes was asked again) and fixed. Across the fourteen scored parts: 88.6 |

## How to run this test setup

- `./go-live/run.sh verify` — unit tests and the `*IT` tests. Loads `.env` then `.env.golive`;
  plain `mvn verify` has no database password and fails, which is on purpose.
- `./go-live/run.sh api` — API on 8081 against `soz_test`. `./go-live/run.sh web` — 4300.
- `python3 -I go-live/coverage-gen.py` — rebuilds the COVERAGE.md rows, keeps the filled columns.
- Databases in `.localdb` (port 55432): `soz` untouched, `soz_test` for the app and the browser,
  `soz_it` for the backend tests. `ItDatabaseConfig` empties `soz_it` before every context and
  refuses to clean any other database.

## For Mohammad

- **`docker compose build` could not be tried**: this machine has no Docker at all. Both
  Dockerfiles and the compose file were read instead, and the one fault found (the image build
  carried the browser tests and their saved sign-ins) is fixed. The new Caddy log filter could
  not be run either. Build the images once on a machine with Docker, then
  `docker compose config` and `caddy validate --config Caddyfile`, before going live.
- **`scripts/backup.sh` itself could not be run**: it works through `docker compose exec`, and
  this machine has no Docker. What it does was done by hand instead, with the same flags, and is
  in `go-live/logs/db-backup-restore.txt`: a 110 KB dump of `soz`, restored into an empty database
  with no error and the same row counts. Run the script itself once on the server, as
  `docs/deploy.md` says, before going live.
- **The Dutch titles say the house name twice.** The eight English `*.seo.title` texts were put
  right (ANG-03); `nl.json`, `ku.json` and `ar.json` still carry "— Soz Publishing" inside the
  title, so those pages read "… — Soz Publishing — Soz Publishing". One line each, when the other
  languages are worked on.
- **The cookie bar still covers the foot of a long page.** It is fixed to the bottom and lies over
  what is there until the visitor answers it. In `layout` it was left as it is: it is answered once
  and the answer is kept, and giving the band its own space moves every page on the first visit.
  Worth one look with your own eyes before going live.
- **The admin's own screens are not translated yet.** This run is English only (§2.6); the admin
  was read and measured in English alone.
- **A dependency check against a CVE list still has to run online.** This machine works offline, so
  `npm audit` (0 vulnerabilities, with and without dev) is the only list that could be read. The
  Maven side was only read by eye: Spring Boot 4.2.0, Tomcat 11.0.29, PostgreSQL 42.7.14, PDFBox
  3.0.5, Flyway 12.11.0, all current. Run OWASP dependency-check or Trivy once before going live.

## Baseline, 2026-12-28

| What | Result |
| --- | --- |
| `mvn verify` | BUILD SUCCESS, 5 tests, 0 failures |
| `npm run build` | success, initial 683.55 kB raw / 124.30 kB transfer, 8 SCSS deprecation warnings |
| `npm run lint` | 5 errors (PRE-01), clean since phase `angular` |
| `npx knip` | 2 hits, both false (PRE-02) |
| `npm audit` | 0 vulnerabilities |

## Findings

All of them, with fix and proof, are in `go-live/FINDINGS.md`: 60 — 15 high, 19 medium, 17 low
and 9 that needed no fix. Every one of the 51 real faults is fixed; all but the Caddy log filter
are proved here, and that one waits on a machine with Docker. Nothing is open. The two numbers that stayed over target are written down under speed, with what was tried.

## Choices made

All of them are in `go-live/CHOICES.md`: no Docker and so no Testcontainers, the hand-written
`ApiClient`, Flyway cleaning before the IT tests, one uuid per table, an address of its own per
test, the saved sign-ins, and what the layout and speed phases decided.

## Speed, before and after (phase 11)

Pixel 5, processor four times slower, slow 4G (1.6 Mbit down, 150 ms), cold, middle of three.
LCP = largest paint, CLS = how much the page jumps, TBT = how long the processor is blocked.

| page | LCP | CLS | TBT | first paint | weight |
| --- | --- | --- | --- | --- | --- |
| front page | 3028 → 2980 ms | 0.000 → 0.000 | 1136 → 978 ms | 1776 → **652** ms | 2103 → 1702 kB |
| shelf | 2868 → 2800 ms | 0.050 → **0.000** | 778 → 780 ms | 1684 → **576** ms | 2037 → 1689 kB |
| one book | 1324 → **544** ms | 0.960 → **0.000** | 551 → 554 ms | 1272 → **544** ms | 1198 → 1047 kB |
| admin orders | 2868 → 2828 ms | 0.101 | 676 → 650 ms | 2868 → 2828 ms | 911 → 919 kB |

On a normal 4G line (4 Mbit, 40 ms) the same four pages: LCP 1516, 1396, 492, 1544 ms, CLS 0.000
everywhere. `SOZ_LINE=4g node e2e/speed.mjs` measures that one.

- **The first JavaScript is inside its budget**: 684.56 kB raw, 125.09 kB over the line, against
  the 700 kB warning in `angular.json`. The stylesheet is 321 kB raw but 27 kB over the line.
- **The lists are not the slow part.** Open: books 8.5 ms/6.6 kB/8 queries, home 20 ms/13 kB/16,
  a book 12 ms/14, related 10 ms/10, authors 13 ms/6. Signed in: admin orders 16 ms/3.2 kB/8,
  admin books 30 ms/8, invoices 29 ms/6, users 15 ms/6, the audit log 24 ms/20 (one question per
  kind of record on the page, as §16 says). No N+1 anywhere: a shelf asks three questions, one
  for the books, one for their pictures and one for their writers.
- **What was left alone**: the largest paint on the front page, the shelf and the admin stays at
  2.8–3.0 s on the slow line, all of it one 108 kB photo. Two attempts made it worse and were
  taken back (SPD-04). The admin's jump of 0.101 is the counting tiles landing after the table;
  holding ground for them did not lower the number, so that was taken back too.

## Later (out of scope now)

- Payments (Mollie, pay, refund, webhook) and SEO are out of scope for the whole run.
- Payment rows got only the uuid column, as §5.2 says; the provider flow itself stays untested.
