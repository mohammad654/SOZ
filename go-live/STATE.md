# Soz go-live — state

The memory between sessions. Kept under 150 lines. Start a session with `/clear`, then
`/soz-go-live` (or "Read GO-LIVE.md and do the next phase").

Branch `go-live`, from tag `pre-go-live` (3d199c9 on `soz/build`). Last session: 2026-12-28.

## Phases

| # | Phase | Status | Proof |
| --- | --- | --- | --- |
| 1 | prepare | done | `mvn verify` green, 5 tests; COVERAGE.md has 178 endpoints + 76 routes |
| 2 | ids | open | |
| 3 | login | open | |
| 4 | email | open | |
| 5 | security | open | |
| 6 | database | open | |
| 7 | api | open | |
| 8 | angular | open | |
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

## Baseline, 2026-12-28

| What | Result |
| --- | --- |
| `mvn verify` | BUILD SUCCESS, 5 tests, 0 failures |
| `npm run build` | success, initial 683.55 kB raw / 124.30 kB transfer, 8 SCSS deprecation warnings |
| `npm run lint` | 5 errors (PRE-01) |
| `npx knip` | 2 hits, both false (PRE-02) |
| `npm audit` | 0 vulnerabilities |

## Findings

| ID | Severity | Where | Problem | Fix | Proof |
| --- | --- | --- | --- | --- | --- |
| ID-01 | high | `auth/MeResponse.java:6` | `/auth/me` answers the numeric user id | open — phase `ids` | read on 2026-12-28; `Long id` in the record |
| PRE-01 | low | `public/book-detail.page.ts:686,693`, `ui/modal.ts:15` | 5 lint errors: a click handler without a key handler, and not focusable | open — phases `angular` and `layout` | `go-live/logs/frontend-lint.log` |
| PRE-02 | none | `proxy.conf.mjs`, `bootstrap` | knip calls both unused; both are used | no fix: `angular.json:80` names the proxy, `src/styles.scss:18` imports bootstrap | `go-live/logs/knip.log` |
| PRE-03 | low | `src/styles.scss` | 8 Sass `@import` / `mixed-decls` deprecation warnings in the build | open — phase `clean` | `go-live/logs/frontend-build.log` |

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
- Graphify ran with `--code-only`: the full run wants an LLM key, and clustering was labelled
  with `GRAPHIFY_BACKEND=none`. 4029 nodes, 12877 edges.

## Later (out of scope now)

- Payments (Mollie, pay, refund, webhook) and SEO are out of scope for the whole run.
- `/api/v1/public/files/{id}`, the cart and `soz-favourites` in the browser still hold numeric
  book ids; phase `ids` must drop or move the saved lists without an error.
