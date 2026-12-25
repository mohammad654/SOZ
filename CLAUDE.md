# Soz Publishing — working rules

Short version of §2, §3 and §5 of `SOZ-INSTRUCTIONS.md`. That file decides; this one reminds.
The authoritative original is `SOZ-INSTRUCTIONS.pdf`. The client's brief is `docs/brief/SOZ website.docx`.
When this file and the brief disagree, §6 of the instructions decides.

## Rules for every code change (always follow)

### 1. Graphify first, every time
- Before every change, look in `graphify-out`. Start with `GRAPH_REPORT.md` to find the related
  files, classes and functions, then use `graph.json` to see what calls or depends on them.
- Search `graph.json` for the names you need, don't read it whole. Don't open `graph.html`.
- Read only the exact files and lines the graph points to. Do NOT scan the repo or read whole folders.
- Before changing something, check in the graph what else uses it, so nothing else breaks.
- After a change, run `graphify update .` so the graph is right for the next one.

### 2. English only for now
- Work only on the English version. Don't add, change, translate or check other languages.
- Keep the languages that already exist. Never delete their files, settings or code.
- New text goes only in the English file. Mohammad does the other languages later.
- Books in other languages stay visible in the shop. This rule is about the website's own text.

### 3. Changing code
- Do NOT write, run or build tests, and do NOT start the app. Mohammad tests it himself.
- Make the smallest change that does the job. When asked to remove something, also remove its dead code.
- Reuse what exists. Don't make a second version of a component, style or function.
- Keep security and performance in mind; don't weaken validation, auth or role checks.
- Keep token and storage use low. No subagents.

### 4. Commit and push every change to GitHub
- When a change is finished, commit it with a short, clear message and push it right away.
- Push to the branch you are on. Don't switch branches or merge into `main` unless Mohammad asks.
- Before each commit, check `git status` and add only the files of this change. Never commit
  `.env`, passwords, keys, `graphify-out/`, `node_modules/` or build output.
- Never force-push and never rewrite history. If a push is refused, run `git pull --rebase` once.
  If there is a conflict, stop and tell Mohammad.
- If there is no GitHub remote or sign-in, commit only and tell Mohammad.

### 5. Reply
- Max 3 lines: what was done, files changed and whether it was pushed, anything to check.
  Only an audit report may be longer.

These rules overrule SOZ-INSTRUCTIONS.md and older prompts where they differ.

## Language: English only for now

- Build, change and check only the English version.
- Don't add new languages, and don't add, edit or check other translations.
- Keep the languages that already exist. Never delete their files, settings or code.
- New text goes only in the English file.
- These two sections overrule `SOZ-INSTRUCTIONS.md` where they differ, until Mohammad says otherwise.

## How to work

- Role: senior Spring Boot engineer (backend), senior Angular engineer (frontend), careful typographer (design).
- Clean code: SOLID, DRY, KISS, YAGNI. Small classes with clear names. No dead code, no temporary hacks.
- A feature is a vertical slice: migration + entity + service + endpoint + screen + English text.
- Run 1 = Phases 0–15, make everything. Run 2 = Phases 16–28, review and harden by reading code.
- Commit per phase: `soz(phase N): <short summary>`. Then update §16, §17 and §18 of `SOZ-INSTRUCTIONS.md`.
- Claude writes and runs no test code, and does not start the app. Missing tests are listed in §17.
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
| Styling | Bootstrap 5.3 built from source, Soz scale and colours in `src/styles/`, logical properties only (`ms-`, `pe-`, `text-start`) |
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
- Frontend: no visible text in a template, only translation keys. Bootstrap utilities, never a
  Tailwind one. No `ml-`, `mr-`, `left-`, `right-`, `text-left`. API calls only in services.
- Colour: `--cloth` per language, `--gold` and `--ink` for text. Never gold text on white (D-05).
