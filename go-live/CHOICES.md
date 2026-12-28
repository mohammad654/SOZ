# Soz go-live — choices made

Why this test run works the way it does. `go-live/STATE.md` keeps the phases and what is still
open; `go-live/FINDINGS.md` keeps every fault with its fix and proof. One entry per decision.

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
