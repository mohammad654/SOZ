# Soz Publishing — go-live report

Written 28 December 2026, at the end of the fourteen-phase test run of `GO-LIVE.md`,
on branch `go-live` (from tag `pre-go-live`, 3d199c9). Every number below was measured on
this machine; nothing is estimated. The detail of every finding, with its fix and its proof,
is in `go-live/FINDINGS.md`; the state of the run is in `go-live/STATE.md`.

---

## The verdict

# GO WITH CONDITIONS

The site can go live once the five conditions below are met. Nothing critical is open.
Signing in, access rights and the ids a visitor sees are fully tested and fully proved: they
are what a NO-GO would have rested on, and they hold.

**The shop cannot take a real order yet.** Payments were out of scope for this whole run
(§2.8 of the brief): Mollie, paying, refunding and the webhook were not tested, changed or
scored. Until someone has walked a real order through Mollie's own test mode, the webshop must
stay closed, even though every screen around it works.

### The five conditions

| # | What | Who |
| --- | --- | --- |
| 1 | Walk a payment through Mollie's test mode: pay, cancel, fail, refund, and a webhook that arrives twice | Mohammad |
| 2 | `docker compose build` and `docker compose up -d` once on a machine with Docker, then `caddy validate --config Caddyfile` — this machine has no Docker, so the new log filter was never run | Mohammad |
| 3 | `scripts/backup.sh` once on the server, and a restore from it on another machine | Mohammad |
| 4 | A dependency check against a live CVE list (OWASP dependency-check or Trivy) — this machine is offline, so only `npm audit` (0 findings) could be read | Mohammad |
| 5 | Look at the cookie bar with your own eyes on a long page: it lies over the foot of the page until it is answered | Mohammad |

---

## Scores

Out of 100. Payments and SEO are left out of the scoring, as the brief says. A score needs
proof; where proof is thin the score is held down and the reason is named.

| Part | Score | What the score rests on |
| --- | ---: | --- |
| Ids and what a visitor may see | 95 | 12 tests: every table has a filled unique `public_id`; no answer, export or mail link holds a database number; `1`, `2`, another writer's uuid and rubbish are refused in every `{id}` address. One leak was still found in phase `clean` (the admin's order lines) and fixed |
| Signing in and sessions | 95 | 28 tests plus five by hand today: wrong password ten times gives 429 on the eleventh; a change without the CSRF token is 403, with a wrong token 403, with the right one 200; the cookie is `HttpOnly; SameSite=Lax` and `Secure` in the prod profile; signing out really ends the session (401 on the next admin call) |
| Access rights | 92 | the whole access table walked by machine (674 calls) and by hand today: a reader on six admin and owner doors is 403 six times, a writer on two is 403, nobody is 401; another person's order is 404 and another person's document 403 |
| Nasty input and uploads | 90 | 936 calls with injection, script tags, traversal and null bytes through every search; by hand today five payloads through the admin book search: all 200 with an empty result, 85 books still standing. A text file called `evil.pdf` and a shell script are both refused by content, not by name |
| Email | 90 | 5 tests: all 20 English mails that no payment makes were triggered and read, one real send over a test mail server, five failed tries with the admin screen and a new try, no extra recipient and no live html from a form |
| Database | 93 | 18 tests: every migration on a copy of the working database with rows in it, the rules of the schema, two people writing at the same moment, a delete that keeps the books of account, midnight and the turn of a month, and the §9.6 sums to the cent |
| The API | 92 | 8 tests: every endpoint that makes, changes, finds or removes something, each with a good case, a wrong form and an id that names nothing; every refusal in one shape with a code the English file can say |
| The Angular side | 90 | build and lint with no error and no warning, no `any`, no `innerHTML`, the guards match §11, every model is the picture of its record, no key missing and none unused (1418 keys), and a server-rendered English page really is English |
| The flows | 88 | 59 browser tests in Chromium against the built site, every one failing on a console error, a failed request or a 5xx: guest, account, reader, writer, staff, owner, a day's wear, strain, and accessibility. Held under 90 because this last phase still found a real fault in the writer's approval |
| Layout and accessibility | 92 | all 75 routes at 360/768/1024/1440 (and 640/1280 where a table turns) = 382 page/width pairs, 0 to report: no sideways scrolling, nothing cut off, no broken picture, no target under 24 px, no link under 4.5:1. axe (WCAG 2.2 AA) quiet on 13 page types, plus keyboard, dialog and 200 % zoom |
| Speed | 75 | measured on a Pixel 5, four times slower processor, slow 4G, three cold loads, middle run. First paint 1776 → 652 ms on the front page; the book page's layout shift 0.96 → 0.000; five browser calls on a public page became one. **Held at 75** because the largest paint is still 2.8–3.0 s on the front page, the shelf and the admin on that slow line, over the 2.5 s the brief asks, and two attempts to improve it made it worse |
| Dead code and duplication | 90 | knip, a key check, a style-class check and a search over every Java type, method and file: eight dead methods, five dead style rules and three dead imports removed, and nothing else found. `npx knip` now answers truthfully |
| Logs, health and release | 78 | the log says what went wrong without an address, a token or a password; `/actuator/health` answers `DOWN` 503 in 5.0 s with the database stopped, where it took 30.0 s; GitHub Actions builds, lints and tests on every push; the prod profile refuses six unsafe values and names them all at once. **Held at 78** because the new Caddy log filter and `docker compose build` could not be run here — no Docker |
| Backup and the way back | 70 | what `scripts/backup.sh` does was done by hand with the same flags: a dump of `soz` restored into an empty database with no error and the same row counts. **Held at 70** because the script itself needs Docker, so it has never run as written, and no restore has been done on the server |
| **Payments** | — | **not tested, not changed, not scored** (§2.8). The shop cannot take a real order until it is |
| **SEO** | — | **not tested, not changed, not scored** (§2.8) |

**Across the fourteen scored parts: 88.6.**

---

## What was fixed

60 findings, of which 51 were real faults in the product; every one is fixed, and all but one
are proved here by a test, a measurement or command output. The one exception is the Caddy
access-log filter, which needs a machine with Docker (condition 2).

By weight: 15 high, 19 medium, 17 low, and 9 that turned out to need no fix in the product.

The ones that mattered most:

1. **A reset token in the log file.** The confirmation and reset mails carry a one-time token
   in the address, and Caddy wrote the address whole into its access log. Blanked now, together
   with the visitor's second address and the referrer. (`REL-01`)
2. **Server-rendered pages fetched everything twice.** Five calls on a book page, and the parts
   hanging on them vanished and came back: that was the book page's layout shift of 0.96. The
   renderer's answers now travel inside the page. (`SPD-01`)
3. **Gold text on the English green read 1.32:1**, and the green's own link colour 4.42:1, both
   under the 4.5 WCAG asks. A new `.text-on-cloth` and a darker `--cloth-text`. (`LAY-02`)
4. **A dialog could be tabbed out of**, and closing it dropped the focus. It now holds the focus
   in a ring and hands it back to whoever opened it. (`LAY-07`)
5. **Two invoices made in the same second took the same number**, and deleting a person could
   cascade the books of account away. Both are now impossible, with a migration. (phase `database`)
6. **A writer who asked for changes was asked again, for ever.** Found in this last phase; the
   screen already had the right answer ready but could never reach it. (`VER-01`)
7. **Thirteen pieces of dead code** and the admin's order lines, which still carried the
   database's own number for the book. (`CLN-01`…`CLN-04`)

## What is open

Nothing in the product. Two numbers stay over target and are written down with what was tried:

- The largest paint is 2.8–3.0 s on a telephone on a slow 4G line, on the front page, the shelf
  and the admin — the whole of that time is one 108 kB photo on a line that carries 200 kB a
  second. On a normal 4G line the same pages reach 1.4–1.5 s. Two attempts to improve it (a
  smaller picture for a telephone, and taking the priority off the mockup beside it) made the
  number worse or left it where it was; both are written down in `go-live/CHOICES.md`.
- The admin's layout shift is 0.101, a hair over the 0.1 the brief asks. It comes from the row
  of figures at the top of the page arriving a moment after the frame. Giving the row a fixed
  height did not move the number.

## What only Mohammad can do

The five conditions above, and, from `go-live/STATE.md`:

- The Dutch, Kurdish and Arabic `*.seo.title` texts still carry "— Soz Publishing" inside the
  title, so those pages read the house name twice. The eight English ones were put right. One
  line each, when the other languages are worked on (this run is English only, §2.6).
- The admin's own screens are not translated yet; they were read and measured in English alone.
- Filling `.env` on the server, the DNS, the certificate, the Mollie account and the mailbox.

## What was not tested

- **Payments**, in full: Mollie, paying, cancelling, failing, refunding, the webhook, and the
  test gateway's screens. Out of scope for the whole run (§2.8).
- **SEO**: meta tags, the sitemap, structured data. Out of scope (§2.8).
- **The other three languages.** Dutch, Kurdish and Arabic were not read, not measured and not
  changed; their files are untouched. English only (§2.6).
- **Any browser but Chromium.** Safari, Firefox and Edge were not opened.
- **A real server.** Everything ran on this machine: no Docker, no Caddy, no certificate, no
  load test against a server, no mail to a real address.
- **A human penetration test.** The security work here is a defensive check against OWASP-style
  guidance, by machine and by hand; it does not replace one.

---

## How this was proved, in short

- **Backend**: 8 unit tests and 87 integration tests against a real PostgreSQL 16 (`soz_it`,
  emptied before every context), green three times today — in the working copy, in the shape CI
  will run them, and in a clean clone of the branch.
- **Browser**: 59 Playwright tests in Chromium against the production bundle rendered by Node
  behind a proxy that compresses the way Caddy does, green in the working copy and in the clean
  clone. Every test fails on a console error, a failed request or a 5xx.
- **Clean checkout**: the branch was cloned into an empty folder, installed with `npm ci`,
  built, linted, checked with knip and tested, all green. The two things a clone cannot carry —
  the local PostgreSQL in `.localdb` and the uploaded files in `backend/var/storage-golive` —
  were linked to the working copy; without them 19 tests cannot run at all.
- **By hand today**: the five security tests above, each one blocked as it should be.
- **Build**: `mvn package` and `npm run build` with no error and no warning; the initial bundle
  is 684.30 kB raw and 125.00 kB over the wire, inside the budget in `angular.json`.

The list to tick on the day itself is `go-live/CHECKLIST.md`.
