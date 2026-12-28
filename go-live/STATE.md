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
| 9 | flows | open | |
| 10 | layout | open | |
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

| ID | Severity | Where | Problem | Fix | Proof |
| --- | --- | --- | --- | --- | --- |
| ID-01 | high | `auth/MeResponse.java:6` | `/auth/me` answered the numeric user id | fixed in `70b1155`: every table has `public_id uuid` (V9–V14) and the API only ever shows it | `go-live/logs/ids-get-numeric.txt` empty over 300 calls |
| ID-02 | high | `writer/WriterService.java:210` | `GET /writer/documents?projectId=` answered 200 with an empty list for another writer's project, so a well formed id told the asker the project exists | fixed: the project must be this writer's, else 404 | `StrangeIdsAreRefusedIT.someoneElsesRecordIsNotFound` |
| ID-03 | high | `owner/OwnerRepository.java:22` | after the audit query took a join, the sort fallback named `l.at` as a key, so `GET /owner/audit` answered 500 (`non-integer constant in ORDER BY`) | fixed: the fallback is the request name `at`; the JSON scan now fails on any 5xx as well | `go-live/logs/ids-get-scan.txt` has `200 owner /api/v1/owner/audit` |
| ID-04 | medium | `db/demo/demo-data.sql:359` | two demo notifications linked to `/writer/projects/3`, a number in a link a writer clicks | fixed: the seed takes the project's `public_id` | `go-live/logs/ids-mail-links.txt` empty |
| ID-05 | low | `frontend` templates | `npx tsc --noEmit` does not read Angular templates: four `form.authorId === 0` tests survived the change to a uuid and only `npm run build` found them | fixed; from now on a frontend change is proved with `npm run build`, not with `tsc` | `go-live/logs/ids-web-build.log` |
| LOG-01 | high | `auth/AuthService.java:115` | registering hashed the password only for a new address, so the answer said which addresses exist: 26 ms against 505 ms | fixed: the password is hashed before the address is looked up, so both paths cost the same bcrypt | `RegisterIT.anExistingAddressIsNotFaster`, ratio 0.05 → over 0.5 |
| MAIL-01 | high | `common/mail/OutboxSender.java:50` | the words of a mail stayed in `mail_outbox` after sending, so a one-time reset link sat in the database in plain form | fixed: the body of a mail that really went out is blanked; address, subject and count stay for the admin screen | `MailReallySentIT.aSentMailReachesOneRecipientAndItsWordsAreBlanked` |
| MAIL-02 | medium | `common/privacy/RetentionJob.java:39` | nothing ever cleared `mail_outbox`, so who was written to and about what piled up without end | fixed: mail sent longer than `soz.retention.sent-mail-days` (90) ago is removed by the nightly job; a stuck mail stays | `MailReallySentIT.oldSentMailIsRemovedAndAStuckOneIsKept` |
| MAIL-03 | none | `common/mail/OutboxSender.java:54` | with mail switched off a row is still marked sent, so that mark proves nothing | no fix: it is how a developer reads mail without a mail server; production has mail on, and the tests read the table, not the mark | `GO-LIVE.md` §5.4 says so itself |
| SEC-01 | medium | `writer/WriterService.java:211` | a writer with no work of their own got 200 and an empty list for `documents?projectId=`, where `GET /writer/projects/{id}` gives 404, so the two answers differed | fixed: no work of one's own means a named project is somebody else's, so 404 | `OtherPeoplesDataIT.aNewWriterSeesNothingOfAnotherWriter` |
| SEC-02 | medium | `common/privacy/RetentionJob.java` | `docs/data-inventory.md` left three periods to a human: sent mail, answered messages and the log. At go-live that means they never happen | fixed: the nightly job now carries out all three (90, 730 and 730 days) and the inventory names the job | `PrivacyIT.theWrittenPeriodsAreTheRealOnes` |
| SEC-03 | none | `backend/pom.xml:96` | `spring-boot-devtools` is a dependency of the backend | no fix: the repackaged jar holds no devtools class, checked in `target/soz-api-1.0.0.jar` | `unzip -l target/soz-api-1.0.0.jar \| grep -c devtools` is 0 |
| DB-01 | high | `finance/InvoiceRepository.java:163` | two invoices saved in the same second both read the same highest number, so one was refused by the unique rule and lost; the office would have to type it again | fixed: the number is taken behind `pg_advisory_xact_lock` on the year, so the second caller waits a moment and gets the next number | `TwoAtOnceIT.twoInvoicesInTheSameSecondAreNumberedCleanly` |
| DB-02 | high | `db/migration/V1__schema.sql` | six foreign keys said ON DELETE CASCADE, so removing a book or an author would have taken their sales, agreements, costs, payouts and stock history with them. The screens refuse such a delete, but the database allowed it | fixed in `V15__money_rows_are_never_cascaded.sql`: RESTRICT on all six; the lines of an invoice and the payments of an unpaid order stay cascaded on purpose | `DeletingKeepsHistoryIT.noCascadeReachesTheMoney` |
| DB-03 | low | `finance/InvoiceRepository.java:35` | the invoice list asked for every invoice ever made, with no maximum | fixed: the newest 500, and the CSV export for a whole year | `go-live/logs/db-list-queries.txt` names the four lists without a maximum and why the other three are bounded |
| LOG-02 | medium | `common/ratelimit/ClientAddress.java:21` | the list of private networks held the prefix `172.2`, so a visitor from a public address such as `172.200.0.1` was taken for the proxy and could set their own rate limit key with a header | fixed: 172.16.0.0/12 is matched exactly | `ClientAddressTest`, 8 cases |
| API-01 | medium | `common/error/GlobalExceptionHandler.java:66,83,95,117` | a field problem carried the validator's English sentence as its code, so the page asked for the key `error.field.must not be blank`, which no language file has, and the visitor saw that key under the input | fixed: the rule that was broken is mapped to the codes the files know (`required`, `length`, `invalid`) | `ErrorShapeIT.everyRefusalLooksTheSame`, which reads `en.json` for every code it is sent |
| API-02 | low | `common/config/JacksonConfig.java:28` | a form that left out a tick box or a number made the whole body unreadable, and the answer could only say "malformed request" without naming a field | fixed: a missing primitive is false or zero, which the rules on that field then refuse by name | `ChangingThingsIT.thePublishingAndOwnerScreensChange` moves a project without sending `override` |
| ANG-01 | high | `core/i18n/language.guard.ts:18` | the guard set the language but did not wait for its words, so every server-rendered page was sent out with the keys in it (`nav.signin` as a button's text and in its aria-label) and the browser only put it right after hydration — which is also a text mismatch for hydration itself | fixed: `LanguageService.use` answers when the file is in memory and the guard waits for that answer | `curl` of the eight public English pages: no key in the html, `go-live/logs/angular-ssr.txt` |
| ANG-02 | medium | `app.config.ts:36` | the shell is drawn before the route is active, so an English page started in Dutch and carried the whole Dutch file with it (262 kB of html, two dictionaries) | fixed: Transloco starts in the language of the address, read from the request on the server and from the address bar in the browser | the same page is 205 kB and holds `/i18n/en.json` alone |
| ANG-03 | low | `frontend/public/i18n/en.json` | every public page's tab title said the house name twice ("Books — Soz Publishing — Soz Publishing"), because the eight `*.seo.title` texts carried it and `SeoService` adds it | fixed: the English texts name the page only | the eight titles in `go-live/logs/angular-ssr.txt` |
| ANG-04 | low | `ui/header.ts:429` | the band listened to scrolling and never stopped, where the other three such components do | fixed: the listener goes with the component, as in `ui/to-top.ts` | `grep removeEventListener` in the four |
| ANG-05 | none | 20 admin pages | a loaded list is copied into a writable signal by an `effect`, where `linkedSignal` is the modern form | no fix: the copy is what the screen changes afterwards, the effect is guarded, and rewriting twenty screens before the browser tests of `flows` is the bigger risk | `admin/users.page.ts:364` |
| PRE-01 | low | `public/book-detail.page.ts:686,693`, `ui/modal.ts:15` | 5 lint errors: a click handler without a key handler, and not focusable | fixed in phase `angular`: the scrim of the dialog and of the large picture is a button, so a click beside it closes it with the keyboard as well | `npm run lint`: all files pass |
| PRE-02 | none | `proxy.conf.mjs`, `bootstrap` | knip calls both unused; both are used | no fix: `angular.json:80` names the proxy, `src/styles.scss:18` imports bootstrap | `go-live/logs/knip.log` |
| PRE-03 | low | `src/styles/_bootstrap-utilities.scss:207`, `angular.json:36` | the build warned five times: four times about `16 / 9` read as a division, once that silencing `mixed-decls` is obsolete | fixed in phase `angular`: a ratio is handed over as the text CSS wants, and the obsolete silence is gone | `npm run build`: no warning at all |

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
- Graphify ran with `--code-only`: the full run wants an LLM key, and clustering was labelled
  with `GRAPHIFY_BACKEND=none`. 4029 nodes, 12877 edges.

## Later (out of scope now)

- Payments (Mollie, pay, refund, webhook) and SEO are out of scope for the whole run.
- Payment rows got only the uuid column, as §5.2 says; the provider flow itself stays untested.
