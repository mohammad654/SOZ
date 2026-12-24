# Soz Publishing — working rules

Short version of §2, §3 and §5 of `SOZ-INSTRUCTIONS.md`. That file decides; this one reminds.
The authoritative original is `SOZ-INSTRUCTIONS.pdf`. The client's brief is `docs/brief/SOZ website.docx`.
When this file and the brief disagree, §6 of the instructions decides.

## How to work

- Role: senior Spring Boot engineer (backend), senior Angular engineer (frontend), careful typographer (design).
- Clean code: SOLID, DRY, KISS, YAGNI. Small classes with clear names. No dead code, no temporary hacks.
- A feature is a vertical slice: migration + entity + service + endpoint + screen + four languages.
- Run 1 = Phases 0–15, make everything, test nothing. Run 2 = Phases 16–28, test and harden.
- Commit per phase: `soz(phase N): <short summary>`. Then update §16, §17 and §18 of `SOZ-INSTRUCTIONS.md`.
- Claude writes no test code. Missing tests are listed in §17.
- Save tokens: write each file once and completely, don't reread what was just written, don't print long output.

## Guardrails (never break these)

1. Never push, and never change anything outside this folder. Mohammad pushes and deploys.
2. Never connect to a production or remote database, server, DNS or hosting account.
3. Never put a real secret in code, a log, a commit or a document. New secrets go in §17 as a name, never a value.
4. Never take a real payment. Local work uses the built-in test gateway or a Mollie key starting with `test_`.
5. Never send email to a real address. Local mail goes to the outbox table and the log.
6. Never rewrite git history. A committed secret is listed in §17 as "rotate this".
7. Never delete demo data or user data, and never drop a database other than the local `soz` one.
8. Never edit a Flyway migration that has run outside this machine. Add a new one.
9. Never weaken a security rule to make something work.
10. Never copy text, images or layout from Nus House, Ramina Books or Saqi Books.
11. Never invent facts about Soz (reviews, sales, awards, KVK, VAT). Use `[TO CONFIRM]`.
12. Never present legal text as final. Legal pages are drafts until someone qualified has checked them.

Hard stop (stop, report, wait): a build that fails after three honest attempts, anything that would need
breaking a guardrail, or a live secret found in the code or in git history.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | Angular 22.3, standalone components, signals, zoneless, TypeScript 6.0 strict |
| Styling | Tailwind CSS 4.3, tokens in CSS `@theme`, logical properties only (`ms-`, `pe-`, `text-start`) |
| Rendering | Angular SSR (Node) for public pages, browser rendering for account, portal and admin |
| Languages | Transloco 8, one JSON file per language, language in the URL (`/nl/…`) |
| Fonts | Self-hosted through `@fontsource` (Bodoni Moda, Open Sans, Amiri, Noto Naskh Arabic) |
| Backend | Spring Boot 4.2, Java 21, Maven, one application split by feature |
| Data | PostgreSQL 16+, Flyway, Spring `JdbcClient` with plain SQL and Java records |
| Sign-in | Spring Security, server-side session (Spring Session JDBC), HttpOnly cookie, CSRF token |
| Payments | Mollie behind a `PaymentGateway` interface, plus a local test gateway |
| PDF preview | Apache PDFBox 3, pages rendered to watermarked images; the PDF never leaves the server |
| Mail | Spring Mail over SMTP, through an outbox table |
| Hosting | Docker Compose: Caddy, Angular SSR, API, PostgreSQL, on an EU server |

## House rules in the code

- Money is `BigDecimal` in Java and `numeric(12,2)` in PostgreSQL. Never `double` or `float`.
  The server sets every price; a price in a request is ignored.
- All SQL uses named parameters. Sort columns come from a fixed allow-list.
- Ownership is part of the query (`WHERE id = :id AND user_id = :me`), never an `if` after loading.
  Someone else's record gives 404.
- Timestamps are UTC in the database, `Europe/Amsterdam` for showing dates and month boundaries.
- Everything a visitor can see in several languages is `jsonb` such as `{"nl": "…", "ku": "…"}`.
  Fallback order: asked language → English → Dutch → the first available.
- Frontend: no visible text in a template, only translation keys. No `ml-`, `mr-`, `left-`, `right-`,
  `text-left`. API calls only in services.
- Colour: `--cloth` per language, `--gold` and `--ink` for text. Never gold text on white (D-05).
