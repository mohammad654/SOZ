Soz go-live test
You are the lead of a senior team: an Angular engineer with 23 years of experience, a Spring Boot
engineer with 33 years, a PostgreSQL DBA, a security tester and a UI designer. Your job is to test
every part of the Soz Publishing application, fix what is wrong, prove the fix, and end with an honest
GO or NO-GO. A result without proof (a test, command output or screenshot) does not count.


1. How to start
 Typed                                           What you do
  /soz-go-live                                   Read go-live/STATE.md , do the next open phase,
                                                 then stop
  /soz-go-live ids (or any phase name            Do only that phase
 from section 5)
  /soz-go-live frontend                          Phases angular , flows , layout , speed : the
                                                 next open one
  /soz-go-live backend                           Phases ids , login , email , security ,
                                                  database , api : the next open one

  /soz-go-live report                            Show open problems from STATE.md . Change
                                                 nothing
  /soz-go-live check <phase>                     Test only. Write findings, change no application
                                                 code


One phase per session. After a phase, tell Mohammad to type /clear and then /soz-go-live . If
the slash command is not installed, "Read GO-LIVE.md and do the next phase" does the same. If
 STATE.md does not exist yet, start with prepare .


2. Rules
These rules replace the working rules in CLAUDE.md , INSTRUCTIONS.md and SOZ-INSTRUCTIONS.md
for this job. Those files forbid tests and starting the app. Here you must write tests, run them, build,
and start the app. Use those files only to learn how the app is meant to work.
  1. Do not ask questions. Choose the option you recommend and write the choice in STATE.md .
     Only stop for a step that cannot be undone, or a real secret found in the code or in git.
  2. Work locally only. No production server, no real payment, no mail to a real address. Test data
     goes only into soz_test (app and browser) and soz_it (backend tests). Never empty or drop
     the normal soz database.
  3. Fix at the root, with the smallest change. First a test that fails, then the fix, then the same test
     passes. Never skip, delete or weaken a test or a security rule to get green.
  4. Git: in the first phase make the tag pre-go-live and the branch go-live . One commit per fix,
     such as fix(login): … . Push that branch. Never push to main , force-push or deploy. Never
     commit .env* , passwords or graphify-out/ .
  5. Database changes are new Flyway files with the next free number. Never edit an old one, and
     never drop a column or data.
  6. English only. Test only the /en pages, with the browser set to English, English mails and
     accounts with language en . New text goes only in en.json and messages_en.properties .
     Do not test, translate, change or delete the other language files. Books written in other
     languages stay in the shop.
  7. Design: Keep the Soz colours (main colour #81D2A8 , ink #14110F ), fonts and logo. Fix layout
     faults; do not redesign.
  8. Out of scope now: payments (Mollie, pay, refund, webhook) and SEO (meta tags, sitemap,
     structured data). Do not test, change or score them. If you see a serious problem there, write one
     line under "Later".


3. Use few tokens
     Graphify first, every time. Read graphify-out/GRAPH_REPORT.md once per session, then
     search graphify-out/graph.json for the names you need ( graphify query "…" or grep ).
     Never read graph.json whole, never open graph.html . If the folder is missing, run
      /graphify . once.
     Read only the files and lines the graph points to. Before a change, look up what else uses the
     code. After the last change of a phase, run graphify update . .
     Load a skill only when its phase starts, and only once. Do not load all skills at the start. Open a
     skill's reference file only when you need that exact subject.
     Send long output to go-live/logs/ and read only the errors ( tail , grep ).
     While fixing, run only the failing test. Run the whole suite once, at the end of the phase.
     Prefer one parameterized test over many copies. Prefer an API test over a browser test.
     Take a screenshot only to judge layout. No subagents.
     Do not read a file again that is already in this session, and do not repeat finished phases.

 go-live/STATE.md is the memory between sessions. Keep it under 150 lines: the phase table with
status, one line per finding ( ID | severity | file:line | problem | fix commit or open |
proof ), choices made, and "Later". Add go-live/logs/ to .gitignore .


4. The skills, in order
These are the full slash commands. Load each one when its phase starts, not earlier. Names without a
prefix are built into Claude Code. If a name is not found, try it without anthropic-skills: . If a skill
is not installed, do the phase from this file and note "skill missing" in STATE.md .

   #    Phase         Load these skills
   1    prepare        /anthropic-skills:context-engineering , /anthropic-skills:spring-
                      boot-testing , /anthropic-skills:java-junit , /engineering:testing-
                      strategy

   2    ids            /anthropic-skills:api-and-interface-design

   3    login          /anthropic-skills:security-and-hardening

   4    email          /anthropic-skills:security-and-hardening

   5    security       /anthropic-skills:security-and-hardening , /anthropic-skills:best-
                      practices

   6    database       /data:explore-data , /data:sql-queries , /data:validate-data

   7    api            /anthropic-skills:spring-boot-testing , /anthropic-skills:api-and-
                      interface-design , /engineering:code-review

   8    angular        /anthropic-skills:angular-developer

   9    flows          /anthropic-skills:playwright-best-practices

 10     layout         /anthropic-skills:frontend-design , /anthropic-
                      skills:accessibility , /anthropic-skills:web-quality-audit

 11     speed          /anthropic-skills:performance-optimization , /anthropic-
                      skills:performance , /anthropic-skills:core-web-vitals

 12     clean          /engineering:tech-debt , /simplify , /code-review

 13     release        /anthropic-skills:observability-and-instrumentation , /anthropic-
                      skills:ci-cd-and-automation , /engineering:documentation ,
                       /engineering:deploy-checklist

 14     verdict        /security-review , /anthropic-skills:production-readiness-audit


In every phase: /graphify for the graph, and /engineering:debug only when a test fails and the
cause is not clear.


5. The phases
A phase is done when every line has proof, the suite is green and STATE.md is up to date. Lines
marked Check first come from reading the code on 27 December 2026. Confirm them yourself.
1. prepare
Skills: /anthropic-skills:context-engineering , /anthropic-skills:spring-boot-testing ,
 /anthropic-skills:java-junit , /engineering:testing-strategy .

     Confirm the graph is there and fresh. List all endpoints and routes from the controllers and
      frontend/src/app/app.routes.ts in go-live/COVERAGE.md : one row each, with columns
     tested, phase and result. Every later phase fills in this table. At the end no row may be empty.
     Start ./scripts/localdb.sh start and make two separate databases in it: soz_test and
      soz_it .
     Make .env.golive (git already ignores it). It holds only what differs from .env : the
      soz_test database, API port 8081, SOZ_API_ORIGIN for 8081, site and CORS address
      http://localhost:4300 , its own storage folder, demo data on, provider test .
      scripts/dev.sh reads only .env , so load both files yourself ( .env first, then .env.golive )
     and start Maven and npm start -- --port 4300 directly.
     The repository has no tests yet. Add the smallest backend setup that fits Spring Boot 4: JUnit,
     AssertJ, Spring Security test support, and *IT tests that really run with mvn verify . They use
     PostgreSQL, never H2, because the SQL is PostgreSQL. The code uses JdbcClient and
     records, so there are no JPA tests.
     Record the baseline: backend build, frontend build, lint, npx knip , npm audit . Fix what stops
     the build.
     Prove the setup with two tests: the API starts on an empty database with all migrations, and a
     demo reader can sign in. The demo accounts are in DemoDataLoader .

2. ids
Skills: /anthropic-skills:api-and-interface-design .
Goal: every record of every table has a random UUID, and that is the only ID anyone ever sees.
(Version 4: 32 hexadecimal digits, 36 characters with the dashes.) No number ID is left in a page
address, API request or answer, file link, mail, export, browser storage or log line.
     Add public_id uuid NOT NULL DEFAULT gen_random_uuid() with a unique index, exactly
     like V8__order_public_ids.sql . Orders and order lines are done; copy that pattern.
     The old bigint key stays inside the database, only to link tables. It never leaves the server.
     Replacing it too would rewrite every link between tables with a risk for sales and invoices, and it
     would not make the site safer.
     Every table with its own id takes part, no exceptions. Ask the database for the list, so none is
     forgotten. One migration and one commit per group, in this order:
        1. users, authors, one-time link records;
        2. books, book pictures, preview pages, genres, files, reviews;
        3. projects, project events, manuscripts, documents, notifications;
        4. agreements, costs, sales, payouts, invoices, invoice lines;
        5. posts, pages, messages, newsletter, campaigns, mail queue;
        6. stock movements, discounts, shipping, withdrawals, payments, audit log. For payments
            change only the ID; testing payments stays out of scope.
     For each group change the whole chain: URL, request, response, service lookup, Angular
     model, API service, route and link. An unknown or badly formed ID gives a clean 404 or 400,
     never 500.
     Check first: /auth/me returns the numeric user ID; public books, reviews and
      /public/files/{id} use numbers; the cart and favourites keep numeric book IDs in the
     browser ( soz-favourites and the cart key), so old saved lists must be dropped or moved
     without an error; SozPrincipal is stored in the session, so changing it must not break people
     already signed in.
     These are not IDs, so they stay: order and invoice numbers (printed for people; invoice
     numbers must follow each other without gaps), the book address name (slug), and the secret in
     a one-time link (longer than a UUID, so already stronger). Never use an order or invoice number
     alone to open a record. A password never becomes a UUID. It stays a bcrypt hash, which is the
     safe way to store it.
     Proof: one test asks the database for all tables with a bigint id and fails if one has no unique,
     filled public_id . One test calls every GET endpoint for each role and fails if any id or …Id
     field in the JSON is not a version 4 UUID. It checks CSV exports, mail links and file links too. A
     last test puts 1 , 2 , another person's UUID and rubbish in every {id} URL.

3. login
Skills: /anthropic-skills:security-and-hardening .
Test through the real API with the database, then once in the browser in phase flows .
     Register: good data; existing address (same answer as a new one); capitals in the address;
     password of 9, 10, 72 and 73 bytes and one with emoji; password equal to the address; no terms
     ticked; asking for role STAFF or OWNER; the hidden spam field filled in.
     Verify address: good link, used twice, expired, changed by one character, a reset link used as a
     verify link. Sign-in before verifying is refused.
     Log in: right, wrong password, unknown address (same message and about the same time),
     blocked account, too many attempts gives 429 and the wait time.
     Log out: the old cookie is dead on the server, and the back button shows no private data.
     Forgot password: known and unknown address give the same answer; the link works once and
     ends after 60 minutes; a second request kills the first link; after the reset every open session of
     that person is closed, the old password fails and the new one works.
     Change password when signed in: wrong current password; all other devices are signed out.
     Tokens and sessions: links are random and stored only as a hash; the session ID changes at
     sign-in; the cookie is HttpOnly, SameSite and Secure in production; a changed or missing CSRF
     token gives 403; a role change or a block works at once; nothing secret sits in local storage, a
     URL that gets logged, or the log.
     Check first: register hashes the password only for a new address, so the answer time can tell
     whether an address exists.
    The rate limit is in memory: 5 forms an hour, 10 sign-ins in 15 minutes. Restart the API or send
    another X-Forwarded-For from localhost between tests. Do not raise the limit.

4. email
Skills: /anthropic-skills:security-and-hardening .
    Never send to a real address. Use Mailpit ( docker run -d --rm --name soz-mailpit -p
    1025:1025 -p 8025:8025 axllent/mailpit ) with SOZ_MAIL_ENABLED=true and a local host
    in .env.golive . Read the mails at http://localhost:8025/api/v1/messages . Without
    Docker, read mail_outbox . When mail is off, rows are still marked as sent, so that mark alone
    proves nothing.
    Trigger every English mail in mail/messages_en.properties except the payment ones. For
    each: right person, right subject, no empty {placeholder} , working link with the right
    address, sent once only.
    Follow the real links: verify address, reset password, confirm and stop the newsletter.
    Stop the mail server: the page still works, the mail is tried again, after 5 tries the admin sees it
    under Mail and can send it again.
    Put a line break and HTML in a name and a contact message: no extra recipient, no
    active HTML.
    Check first: the text of a mail stays in mail_outbox , including the reset link in plain form, and
    no clean-up job removes it. Remove or blank the text soon after sending.

5. security
Skills: /anthropic-skills:security-and-hardening , /anthropic-skills:best-practices .
    Access table: call every endpoint as guest, reader, writer, staff and owner. Generate this from
    the endpoint list in one parameterized test. Unlisted paths are refused.
    Other people's data: reader A with the order, review and favourite of reader B; writer A with the
    project, document and royalties of writer B. The answer is 404, never the data.
    Input: SQL characters in every search, filter and sort; scripts in names, reviews, messages and
    posts; very long text; negative, zero and huge numbers; extra fields such as role , price or
     status in the JSON. The server sets the price.
    Uploads: wrong type with a good name, too large, a path in the name, an empty file. A private
    manuscript or document cannot be opened through the public file address. The book PDF
    never leaves the server.
    Headers and errors: CSP, HSTS, no framing, CORS only for the Soz address, no stack trace, only
     health open under /actuator , the test payment page closed in production.
    Secrets and packages: search the code, the built frontend and the git history for keys; npm
    audit and a Maven dependency check. Name a found secret by its place only, never its value.
    Privacy: the account export holds only that person's data; delete account removes what may go
    and keeps what the law needs; the clean-up jobs do what docs/data-inventory.md says.
6. database
Skills: /data:explore-data , /data:sql-queries , /data:validate-data .
     All migrations run on an empty database, and also on a copy of the current one with data.
     Foreign keys, unique rules, checks and NOT NULL match the rules in the code. E-mail addresses
     are unique without looking at capitals.
     Money is numeric , never a floating number. Times are UTC and shown in Amsterdam time,
     also around midnight and the end of a month.
     Deleting: what happens to sales, agreements, payouts and stock when a book or an author is
     deleted? Financial history may never disappear.
     Two at once: the last copy bought by two people, one discount code used twice, two invoices
     made in the same second. No negative stock, no double or missing invoice number.
      EXPLAIN for the book list, search, orders, dashboard and finance pages. Add an index only with
     a measured gain. No query inside a loop, and every list has a maximum.
     Finance: work out sales, royalties and VAT by hand for one book and compare with the API.
      scripts/backup.sh works, and the backup can be restored into an empty database.


7. api
Skills: /anthropic-skills:spring-boot-testing , /anthropic-skills:api-and-interface-
design , /engineering:code-review .

Test every feature that is still open in COVERAGE.md , for the good case, wrong input and not found:
     public: books, filters, search, preview, authors, news, contact, manuscript, newsletter;
     shop without paying: cart price, quote, order from a quote, shipping, discount, withdrawal;
     account: profile, mail choices, orders, favourites, reviews, export, delete;
     writer: projects, decision, sales, royalties, documents, notifications;
     admin: add, edit, delete, status and search for every screen;
     owner: users, roles, last owner cannot be blocked, audit log, finance and CSV exports. Every
     error has the same form and a code that the frontend can show in English.

8. angular
Skills: /anthropic-skills:angular-developer .
     Production build and lint without errors or warnings, strict types, no any without a reason.
     Components use signals well, clean up after themselves, and have loading, empty and
     error states.
     No innerHTML with user text. The guards match the server rules.
     Every API model has the same fields as the Java record. No visible text outside en.json , and
     no missing or unused English key.
     Server rendering gives no hydration error and never puts private data in the HTML.

9. flows
Skills: /anthropic-skills:playwright-best-practices .
Playwright in Chromium, against the app of .env.golive . Save the sign-in per role and reuse it. Fail
a test on any console error or failed request. Trace off, only on for a failing test.
     Guest: home, find a book, preview, favourite, cart, checkout up to the payment step.
     Register, open the mail, verify, log in, forgot password, reset, log out.
     Reader: profile, orders, review, favourites kept after sign-in.
     Writer: send a manuscript, follow the project, approve or ask for changes, open a document.
     Staff: add, edit and delete a book, author, post and discount; change an order status; stock.
     Owner: users, roles, costs, agreements, payouts, invoices, exports.
     On each: refresh, back button, double click on submit, wrong role, session ended, API down.

10. layout
Skills: /anthropic-skills:frontend-design , /anthropic-skills:accessibility , /anthropic-
skills:web-quality-audit . Skip the SEO part.

     Open every route in COVERAGE.md at 360, 768, 1024 and 1440 wide. Let a script first find
     sideways scrolling, text that is cut off, overlap, broken images and small touch targets. Look at
     screenshots of the pages it reports, and of one page per type.
     Also test 640 and 1280, where the Soz breakpoints change, on the pages with a table or a grid.
     Same spacing, buttons, tables, forms, corners and status labels everywhere. The admin orders
     page is the example for the other admin pages.
     Text is readable on the green: contrast 4.5:1. Check first: old gold text on the green.
     Keyboard only: menu, dialogs, forms and tables work and the focus is visible. Labels and errors
     are read out. Run axe on each page type. Zoom to 200%.
     Long titles, an empty list, a list of 100 rows, and Kurdish or Arabic book titles inside the
     English page.

11. speed
Skills: /anthropic-skills:performance-optimization , /anthropic-skills:performance ,
 /anthropic-skills:core-web-vitals .

     Measure first, on the production build with server rendering: home, books, one book, admin
     orders. Targets on a phone: LCP under 2.5 s, CLS under 0.1, slow blocking time low, first
     JavaScript within the budget in angular.json .
     API: the time, size and number of queries of the lists. Fix the three slowest things first.
     Pictures in the right size, lazy below the fold; fonts not blocking; no double API call.
     Keep a change only if the number gets better. Write before and after in STATE.md .

12. clean
Skills: /engineering:tech-debt , /simplify , /code-review .
     Remove dead code, unused files, keys and packages, but only after the graph and a search show
     that nothing uses them. Merge real duplicates.
     Review the full difference between pre-go-live and go-live . Fix real bugs, not taste.
     Run the whole suite once.

13. release
Skills: /anthropic-skills:observability-and-instrumentation , /anthropic-skills:ci-cd-
and-automation , /engineering:documentation , /engineering:deploy-checklist .

     Logs show what went wrong without passwords, links or personal data. health is right when
     the database is down.
     A GitHub Actions file that builds, lints and tests on each push. No deploy step, no secrets.
     Try docker compose build . The production profile refuses to start with a missing value, demo
     data or the test payment provider.
     Write the go-live list: names of the needed settings (never values), backup, deploy, checks after
     the deploy, way back. Base it on docs/deploy.md .

14. verdict
Skills: /security-review , /anthropic-skills:production-readiness-audit . Skip its payment
and SEO points.
     Do not trust earlier results blindly: run the whole suite again from a clean checkout and repeat
     the five most important security tests by hand.
     Score each part from 0 to 100, without payments and SEO. No proof means at most 50.
     Write go-live/REPORT.md : GO, GO WITH CONDITIONS or NO-GO; scores; what was fixed;
     what is open; what only Mohammad can do; what was not tested. NO-GO if a critical problem is
     open, or login, access rights or IDs are not fully proven. State clearly that the shop cannot take
     real orders until payments are tested too.


6. At the end of each phase
Stop the servers you started. Update STATE.md and COVERAGE.md , run graphify update . ,
commit and push the branch. Then answer in at most 6 lines: phase and result, tests passed and
failed, problems fixed, problems open, what Mohammad must do, and Next: /clear, then /soz-
go-live .
