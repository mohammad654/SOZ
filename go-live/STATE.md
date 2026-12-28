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
| 11 | speed | open | |
| 12 | clean | open | |
| 13 | release | open | |
| 14 | verdict | open | |

## How to run this test setup

- `./go-live/run.sh verify` — unit tests and the `*IT` tests. Loads `.env` then `.env.golive`;
  plain `mvn verify` has no database password and fails, which is on purpose.
- `./go-live/run.sh api` — API on 8081 against `soz_test`. `./go-live/run.sh web` — 4300.
- `python3 -I go-live/coverage-gen.py` — rebuilds the COVERAGE.md rows, keeps the filled columns.
- Databases in `.localdb` (port 55432): `soz` untouched, `soz_test` for the app and the browser,
  `soz_it` for the backend tests. `ItDatabaseConfig` empties `soz_it` before every context and
  refuses to clean any other database.

## For Mohammad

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

All of them, with fix and proof, are in `go-live/FINDINGS.md`: 45 so far — 11 high, 14 medium,
15 low and 5 that needed no fix. Every one of the 40 real faults is fixed and proved; nothing is
open.

## Choices made

- **No Docker on this machine**, so no Testcontainers. The `*IT` tests use the local PostgreSQL
  in `.localdb` with a database of their own, `soz_it`. Still PostgreSQL, never H2.
- **Spring Boot 4 has no `TestRestTemplate`.** `support/ApiClient` is a small client on the JDK
  HTTP client that keeps cookies, sends `X-XSRF-TOKEN` and never throws on a 4xx or 5xx, so a
  test can judge the answer. Every later phase uses it.
- **Flyway cleans before it migrates** in the tests (`support/ItDatabaseConfig`), because
  `DemoDataLoader` only loads into an empty database. It asks the connection for its own name
  and refuses anything but `soz_it`.
- **`GO-LIVE.md` is the text of `GO-LIVE.pdf`**, put in the repository so a session can read it
  without a PDF reader. The PDF stays the original.
- **Lint errors are not fixed in `prepare`.** They do not stop the build and they belong to the
  phases that own them (`angular`, `layout`).
- **One uuid per table, translated at the edge.** The bigint key stays inside the database and
  links tables; `common/db/PublicIds` turns a uuid into it (404 when there is none) with a fixed
  list of tables, the way `SortColumns` works. Repositories keep `long`, services resolve, DTOs
  carry `UUID`. `SozPrincipal` keeps the internal id: it lives in the session and never leaves.
- **The audit log keeps the number it was written with.** `common/audit/AuditEntities` says which
  table an entity name belongs to, and the owner's screen is given the uuid: one query per kind of
  record on the page, never one per row.
- **Every login case gets its own `X-Forwarded-For`.** The limit stays 5 forms an hour and 10
  sign-ins in 15 minutes; `ApiClient.from(ip)` gives each case an address of its own, which the API
  believes only because the test itself runs on localhost. One test spends a whole limit on purpose,
  to prove the 429 and its `Retry-After`.
- **Nothing secret is kept in the browser.** `localStorage` and `sessionStorage` hold only the
  consent choice, the basket, the favourites, the purchases already counted and the admin's dark
  coat; no token and no password. Checked by reading every use in `frontend/src/app`.
- **An old basket or favourites list in the browser is dropped, not migrated.** `isUuid` in
  `core/favourites.service.ts` throws numeric entries away while reading, so nothing numeric is
  ever sent and no error is shown.
- **The mail server in the test is the test.** There is no Docker and so no Mailpit, so
  `MailReallySentIT` listens on a port of its own and speaks the few lines of SMTP itself. It
  proves the whole road and that one mail has exactly one recipient; `MailThatFailsIT` points the
  same setting at a dead port to prove the five tries and the admin screen.
- **A campaign is what makes the stop link.** `newsletter-goodbye` only exists after a campaign
  went out, so the mail test signs up, confirms, sends a campaign as staff and follows the stop
  link in it. The three campaign mails to demo readers are part of that.
- **A copy of the working database is made with `CREATE DATABASE … TEMPLATE soz`.** No dump file,
  no password on a command line, and `soz` itself is only read. `MigrationsOnDataIT` takes the
  public ids of V8 to V14 off the copy, lets Flyway put them back, counts the rows before and
  after, and drops the copy again. It is the only database that test may make or drop.
- **No index was added.** The five screens of §5.6 were run through EXPLAIN ANALYZE
  (`go-live/logs/db-explain.txt`); every column they filter or sort on already has an index
  (`books_status_idx`, `books_search_idx`, `orders_status_idx`, `sales_date_idx`,
  `sales_book_date_idx`) and the worst plan costs 38. Adding anything now would be a guess.
- **A screen that answers with the whole list again** (genres, codes, rates, papers) does not say which
  row is new, so the tests look the row up by the name the form gave it instead of taking the first
  id in the answer. Changing such a screen is tested through the list, the way the screen works.
- **The layout is judged by a script first, eyes second.** `frontend/e2e/layout-scan.mjs` opens
  every route at four widths with the saved sign-ins and asks the page itself about sideways
  scrolling, text cut off, broken pictures, targets under 24 and the real colour of every link
  (its own colour, thinned by every block above it, over the first painted background). Only what
  it reports, and one page per type, is looked at as a picture: `go-live/screens/`.
- **A target may be 24 through its label.** WCAG 2.5.8 lets a second control that does the same
  work carry the size, so a tick box of 16 is in order when the label beside or around it is big
  enough. The scan takes the larger of the two, and a label that is read out but not printed
  (1 by 1) never counts.
- **The browser tests sign in once per role and reuse it.** `e2e/.auth/<role>.json` is written by
  `sign-in.setup.ts`, which also answers the cookie bar, because that bar stands over the foot of a
  long page and would swallow a Save. Every test gets its own `X-Forwarded-For`, so a run never
  spends another's rate limit.
- **A role change ends every session of that person** (`OwnerService:76`), so the owner's role test
  makes an account of its own in `soz_test` instead of touching the demo reader another test is
  signed in with.
- **A test that changes money data cleans its own leftovers first** (an agreement on 1 January 2027,
  a cost, an invoice), so the suite can run twice in a row without a conflict.
- Graphify ran with `--code-only`: the full run wants an LLM key, and clustering was labelled
  with `GRAPHIFY_BACKEND=none`. 4029 nodes, 12877 edges.

## Later (out of scope now)

- Payments (Mollie, pay, refund, webhook) and SEO are out of scope for the whole run.
- Payment rows got only the uuid column, as §5.2 says; the provider flow itself stays untested.
