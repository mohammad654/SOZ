<!--
  Full text of SOZ-INSTRUCTIONS.pdf, extracted on 2026-12-24 so that Claude can keep a
  progress log in it (the PDF cannot be written to). Sections 1-15, 18 and 19 are the
  text of the PDF. Sections 16 and 17 are maintained by Claude during the run.
  The PDF stays in the repository root as the authoritative original.
-->

# Soz Publishing: Build and Go-Live Instructions
This is the only file an AI needs to build the Soz Publishing website from an empty folder and take it to
launch. It has two runs. Run 1 makes everything (Phases 0–15) and tests nothing. Run 2 tests
and hardens it (Phases 16–28). Within a run, Claude Code works through every phase by itself
without asking. It stops only at the end of the run or at a hard stop (§3), and then reports what needs
Mohammad.

What gets built: a publisher's website and shop in four languages, a writer portal, a reader portal,
an owner's admin area and a finance module, with Angular + Bootstrap 5 in front and Spring
Boot behind.

Part                                                                                               Sections

How to run it, rules and limits                                                                    §1 – §3

What Soz needs, and the decisions already taken                                                    §4 – §6

The design: look, data, API, rules for money and access                                            §7 – §12

The work, phase by phase                                                                           §13

Inventories, log, open points, readiness score                                                     §14 – §18

Prompts to paste                                                                                   §19


Mohammad's standing rules

       Don't ask. Take the default in this file, note it in §17, and continue.
       Keep all demo data. Nothing in this file deletes it. Demo data has its own folder and its own
       switch (§6, D-14).
       Make it first, test it afterwards. Claude tests nothing until the whole application is made:
       no builds, no server, no curl, no browser and no screenshots during Phases 0–14. The first build
       and start is in Phase 15, once everything is written. Testing happens in Run 2, together with
       Mohammad.
       Save tokens. Don't reread files that were just written, don't print whole files or long logs, don't
       explain each step, and don't repeat a check that already passed. Write each file once,
       completely.
       Claude writes no test code. In Run 2, checks are a build, a request to localhost and a
       browser. Mohammad tests the app himself. Missing tests are listed in §17.
       The site must work on desktop, tablet and phone, because the client's brief requires it.
       Every layout check uses three widths: 1440, 768 and 390 pixels, in Chromium (Run 2 only).

Mohammad's security request: every line must be covered

                                                            .‫ ينتهكر‬Vibe Coding ‫ما بدي الويبسايت اللي عملته بالـ‬
                                         Environment Variables. (Phases 1, 16) ‫ وافحص الـ‬،API Keys ‫خّبي الـ‬
                                           )Phases 3, 17( .‫ صح‬Authentication ‫ وضيف‬،Admin Routes ‫أّمن الـ‬
                                                )Phases 3, 8, 9, 18( .‫تأكد إنه كل مستخدم بقدر يوصل لبياناته بس‬
                                                XSS. (Phases 5, 18, 19) ‫ واحميني من‬،‫ للفورمز‬Sanitize ‫اعمل‬
                                               CORS. (Phases 3, 18) ‫ وافحص إعدادات الـ‬،Rate Limiting ‫ضيف‬
                                            Debug Mode. (Phases 19, 26) ‫ وطفي الـ‬،Security Headers ‫ضيف‬
                                         )Phases 19, 21( .‫ واحذف كل إشي مش محتاجه‬،Dependencies ‫حّدث الـ‬
                                                  )Phases 2, 19, 27( .‫ وأّمن الداتابيس‬،‫افحص الملفات المكشوفة‬
                                                          )Phase 3( .‫ للباسوردات بطريقة صحيحة‬Hashing ‫اعمل‬
                                         )Phase 16( .‫ وتأكد إنه ما في معلومات سرية مسّر بة‬Git History ‫افحص الـ‬
                                                                )Phases 27, 28( .‫ كامل‬Security Audit ‫واعمل‬




## 1. Before you start (Mohammad, once, about 10 minutes)


  1. Make the folder. Create an empty folder soz, put this file in it as SOZ-INSTRUCTIONS.md, and put
     the client's Word document next to it as docs/brief/SOZ website.docx. Run git init. If the folder
    already holds the Soz code, leave it: §16 shows which phases are done.

  2. Install: JDK 21, Maven 3.9+, Node 22.22+ or 24, PostgreSQL 16 or newer, Docker (optional),
    Git.

  3. Create a local database for the work:

                 CREATE USER soz WITH PASSWORD 'soz-local-only';
                 CREATE DATABASE soz OWNER soz ENCODING 'UTF8' TEMPLATE template0;


  4. Set up approvals so Claude doesn't ask "yes?" at every step. Use auto mode (Shift+Tab until
     the footer says auto) and save this as .claude/settings.json. Rules under deny always win.

                 {
                     "permissions": {
                       "defaultMode": "acceptEdits",
                       "allow": [
                         "Read", "Edit", "Write", "Glob", "Grep", "WebSearch", "WebFetch",
                         "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)",
                         "Bash(git add:*)", "Bash(git commit:*)", "Bash(git rm:*)", "Bash(git mv:*)",
                         "Bash(git switch:*)", "Bash(git branch:*)", "Bash(git grep:*)", "Bash(git ls-
      files:*)",
                             "Bash(npm ci)", "Bash(npm install:*)", "Bash(npm uninstall:*)", "Bash(npm
      run:*)",
                             "Bash(npm audit:*)", "Bash(npm ls:*)", "Bash(npx:*)", "Bash(node:*)",
                             "Bash(mvn:*)", "Bash(./mvnw:*)", "Bash(java -jar:*)",
                             "Bash(curl -s http://localhost:*)", "Bash(curl -i http://localhost:*)",
                             "Bash(psql -h localhost -U soz:*)", "Bash(pg_dump -h localhost -U soz:*)",
                             "Bash(docker build:*)", "Bash(docker compose:*)",
                             "Bash(ls:*)", "Bash(cat:*)", "Bash(grep:*)", "Bash(find:*)", "Bash(wc:*)",
      "Bash(du:*)",
                           "Bash(head:*)", "Bash(tail:*)", "Bash(mkdir:*)", "Bash(cp:*)", "Bash(mv:*)"
                         ],
                         "deny": [
                           "Bash(git push:*)", "Bash(git reset --hard:*)", "Bash(git clean:*)", "Bash(git
      rebase:*)",
                             "Bash(git filter-branch:*)", "Bash(git filter-repo:*)",
                             "Bash(rm -rf:*)", "Bash(sudo:*)", "Bash(ssh:*)", "Bash(scp:*)", "Bash(rsync:*)",
      "Bash(gh:*)",
                             "Bash(dropdb:*)", "Bash(psql -U postgres:*)",
                             "Read(./**/.env)", "Read(~/.ssh/**)"
                         ]
                     }
                 }


    Don't use --dangerously-skip-permissions: it switches off the deny list too.

  5. Pick the strongest model with /model, and turn on /advisor if your version has it.

  6. Paste the start prompt from §19.
2. How Claude runs this file

      Role: senior Spring Boot engineer for the backend, senior Angular engineer for the frontend,
      and a careful typographer for the design. Write code you would approve in a strict review.
      Clean code: SOLID, DRY, KISS, YAGNI. Small classes with clear names. No dead code, no
      "temporary" hacks.
      Order: Run 1 is Phase 0 → 15. Then stop and report. Run 2 is Phase 16 → 28, and starts when
      Mohammad says so. Don't skip a phase. If a phase can't be finished, mark it blocked with the
      reason in §16 and continue with the next phase that doesn't depend on it.
      For each phase:
         1. Read the sections it names. Build exactly what they say.
         2. Run 1: don't check it. Write it carefully, note any doubt in §16, and go on. Run 2: do the
            checks the phase lists, all at once, then fix every critical, high and medium problem.
            Repeat only the checks that failed.
         3. "Done when" in a Run 1 phase means the code for it is written. It is proven in Run 2.
         4. Commit: soz(phase N): <short summary>.
         5. Write the row in §16, tick proven items in §18, and add anything for a human to §17. Do
            this before the next phase: §16 and §17 are the memory of the run when the
           conversation is compacted.
      Vertical slices: a feature is migration + entity + service + endpoint + screen + four
      languages. It isn't done when only the backend works.
      Checks (Phase 15 and Run 2 only): backend mvn -q -DskipTests package, frontend npm run
      build, then curl or a browser on localhost. Show only errors, not the full output.
      Skills: when a phase names a skill, use it if it exists. If not, do the same work by hand.
      Versions: use the versions in §5. Before adding any other library, look up its current version
      and whether it is still maintained. Prefer the platform over a new dependency.
      Cost: no subagents. Read named files, not the whole tree.
      When this file and the brief disagree, §6 decides. When neither answers, choose the
      simplest option that keeps the other choice open, and log it in §17.




## 3. Guardrails (never break these)


Allowed: creating, editing and deleting git-tracked files in this repo, adding dependencies, creating
and migrating the local soz database, and starting and stopping servers the run started itself.

Never:

   1. Push, or change anything outside this folder. Mohammad pushes and deploys.
   2. Connect to a production or remote database, server, DNS or hosting account.
   3. Put a real secret in code, a log, a commit or this file. New secrets go in §17 as a name, never a
      value.
   4. Take a real payment. Local work uses the built-in test gateway, or a Mollie key that starts with
      test_.
   5. Send email to a real address. Local mail goes to the log or to a local catcher.
   6. Rewrite git history. If a secret was committed, list it in §17 as "rotate this".
   7. Delete demo data or user data, or drop a database that isn't the local soz one.
   8. Edit a Flyway migration once it has run outside this machine. Add a new one.
   9. Weaken a security rule to make something work.
  10. Copy text, images or layout from Nus House, Ramina Books or Saqi Books. They are inspiration
      only.
  11. Invent facts about Soz: no invented reviews, sales numbers, awards, KVK or VAT numbers. Use
      [TO CONFIRM].
  12. Present legal text as final. Legal pages are drafts until Mohammad or the client has them
      checked.

Hard stops (stop, report, wait):

       The backend or frontend can't be built after three honest attempts.
       Continuing would need breaking a guardrail.
       A live secret is found in the code or in git history.




## 4. What Soz needs (requirements from the client's brief)


Source: "SOZ website.docx", in Dutch. The number after R is the chapter in the brief. Every line
must be true at the end. §18 has a line for this, and the final report lists any R-number that isn't
met.

Who Soz is

Soz Publishing is a Dutch publisher of books in Kurdish, Arabic and Dutch, open to other languages
and to translation. It guides writers from idea to publication. Taglines: "Lezen. Beleven.
Verbinden." (home page), "Van idee tot publicatie", "Woorden zonder grenzen". Three audiences:
writers, readers, and the owner.

Requirements

ID          Requirement                                                                                                     Phase

R1.1        Present the full publishing path in 7 steps: intake, editing, design, ISBN, printing, promotion,                6
            presentations and cultural events

R1.2        Present separate services: book and manuscript translation, document translation, editing, design and           6
            layout, print only, ISBN application, promotion

R2.1        Elegant, minimal, literary, luxurious. Serif headings, calm body type, white space, subtle animation            4

R2.2        Each language has its own main colour: Kurdish burgundy, Dutch dark blue, Arabic dark green                     4

R2.3        Text and accents use only black, white and gold-beige, at most two of the three per page                        4

R2.4        Soz is recognisable in every language in spite of the different colours                                         4

R3.1        Fully available in four languages: menus, book texts, forms, services, contact and general information          5

R3.2        Right-to-left layout where the script needs it. Dutch left-to-right (see D-02)                                  5

R3.3        Language switch easy to reach. Same functions in every language                                                 5

R4.0        Main menu: Home, Books, Authors, Publish with us, About, News & events, Contact, Online store                   5

R4.1        Home: opening image, logo and slogan, introduction, featured and newest books, authors, services,               6
            "Publish with Soz", news and events, clear buttons to discover and order

R4.2        Catalogue: covers, titles, authors, genres, search, filters, language filter (Kurdish, Arabic, Dutch, other),   6
            prices, order buttons

R4.3        A page per author: biography, photo, published works, interviews and news, upcoming presentations               6
            and signings

R4.4        Publish with us: why Soz, services, process, working together, all-in packages, manuscript upload               6
            form, contact

R4.5        About: who we are, mission, vision, values, specialisation, international ambition, the story behind the        6
            name
ID        Requirement                                                                                                   Phase

R4.6      News & events: new books, presentations, signings, cultural activities, book fairs                            6

R4.7      Contact: email, phone and WhatsApp, form, Facebook, Instagram, business cooperation                           6

R5.1      A page per book: large cover, 3D view, title, author, short and long summary, pages, format, binding,         6
          ISBN, publication date, language, price, shipping information, order button

R5.2      Look inside: a few pages, as a protected PDF preview                                                          6

R5.3      Shop: cart, checkout, safe payment with iDEAL/Wero, credit card and possibly PayPal, shipping and             7
          return information, automatic confirmation, visible availability

R5.4      Before ordering, the visitor gets a clear price quote with book price, shipping and total                     7

R6.1      Writer portal: own account, own projects, progress per phase, notice at each phase change, sales and          9
          remaining stock, contracts and documents, financial overview and royalties

R6.2      Reader portal: profile, order, follow orders and shipping, history, favourites, discounts and offers, event   8
          invitations

R6.3      Admin: writers, readers, projects, phases, books, sales, stock, orders, payments, documents, contracts,       10
          news, events, promotions

R6.4      Every user reaches only the data they are allowed to see                                                      3, 18

R7.1      Agreements and profit split per writer and per book                                                           11

R7.2      Revenue, author share and publisher share. Costs, income and net profit per book project                      11

R7.3      Invoices, payments and outstanding amounts                                                                    11

R7.4      Books sold, current stock, royalties and amounts owed to authors                                              11

R7.5      Monthly and yearly reports. Export for the bookkeeper                                                         11

R7.6      Calculations follow the contract terms automatically                                                          11

R7.7      For any book at any moment: what it cost, what it earned, what the author is owed, what Soz keeps             11

R7.8      Financial data and author percentages: the authorised administrator only                                      3, 11

R8.1      Newsletter and event invitations with sign-up. Announce new books. Discounts and offers                       12

R8.2      Book reviews and ratings                                                                                      8, 10

R8.3      Facebook, Instagram, WhatsApp. Google Analytics for visits and sales. SEO                                     12, 14

R9.1      Pages: terms, privacy statement (AVG), cookie policy, returns and shipping, payment and delivery,             13
          company details, KVK and VAT

R9.2      Visitors are told clearly how their data is used and what their rights are                                    13

R10.1     Responsive on desktop, tablet and phone. Fast. HTTPS. Automatic backups. Spam protection. Safe                4, 15,
          accounts                                                                                                      19, 26

R10.2     Easy to add books. Ready to extend later                                                                      10

R11.1     Keep the existing domain and mailbox info@sozpublishing.nl, and connect both                                  12, 26

R12.1     Ready for more languages, foreign authors, translators, bookshops, distribution and book fairs                5, 10,
                                                                                                                        11

R13.1     Learn from the three reference sites without copying them                                                     4

R14.1     One coherent whole for writers, readers and the owner                                                         all

R14.2     The client owns everything: domain, hosting, files, data. The client is super-administrator                   3, 26


Contact facts from the brief

Email                                                         info@sozpublishing.nl

Phone and WhatsApp                                            +31 6 18255346
Facebook                                                       https://www.facebook.com/share/1K9tsdnD3W/

Instagram                                                      https://www.instagram.com/sozpublishing

KVK, VAT number, address, legal name, IBAN                     not in the brief → [TO CONFIRM]


What the three reference sites teach (looked at on 2026-12-24)

Site          Worth learning from                                                           Do better

Nus House     Arabic-first shop that also sells Kurdish books, events shown beside books.   No author pages. Crowded,
              Kurdish is in Latin script                                                    uneven headings

Ramina        Language switch at the top (Arabic, English, Kurdish), authors with           No price and no way to order
Books         portraits, a separate services page

Saqi Books    Clear shop with an edition choice, author pages, events, visible basket and   Little sense of place, and one
              account                                                                       language only





## 5. Stack


Checked on 2026-12-24. Use these or a newer patch of the same line.

Layer        Choice                                                      Why

Frontend     Angular 22.3, standalone components, signals, zoneless,     Mohammad's choice
             TypeScript 6.0 in strict mode

Styling      Bootstrap 5.3 from source, the Soz scale, colours and        One layout for both reading directions
             shapes in src/styles/, logical properties (ms-, pe-,
             text-start)

Rendering    Angular SSR (Node) for public pages, browser rendering      Google sees complete pages
             for account, portal and admin

Languages    Transloco 8, one JSON file per language, language in the    Add a language without a new build per language
             URL (/nl/…)

Fonts        Self-hosted through @fontsource packages                    No request to Google (privacy)

Backend      Spring Boot 4.2, Java 21, Maven, one application split      Mohammad's choice. Support for 3.5 has ended
             by feature

Data         PostgreSQL 16+, Flyway, Spring JdbcClient with plain        Exact money, strong constraints, no hidden queries,
             SQL and Java records                                        and the finance reports need SQL anyway

Sign-in      Spring Security with a server-side session (Spring          §11 explains why not JWT
             Session JDBC) in an HttpOnly cookie, plus CSRF token

Payments     Mollie behind a PaymentGateway interface, with a local      Dutch, supports iDEAL, Wero, card and PayPal
             test gateway

PDF          Apache PDFBox 3 turns chosen pages into watermarked         The PDF itself never leaves the server
preview      images

Mail         Spring Mail over SMTP, through an outbox table              No lost mail, and no slow requests

Hosting      Docker Compose: Caddy (HTTPS), Angular SSR, API,            Client owns it, easy to move
             PostgreSQL, on an EU server


Is WordPress + WooCommerce suitable? The brief asks for this to be judged. It would do the shop
and the news well. The writer portal, royalty calculation and finance module would still be custom
code, inside a plugin system that needs constant updates. A custom application fits those parts better
and costs more to build. Mohammad chose Angular and Spring Boot.
Repository layout

 soz/
   SOZ-INSTRUCTIONS.md        this file
   CLAUDE.md                  short version of §2, §3 and §5
   docs/                      deploy.md, data-inventory.md, pentest-report.md, brief/
   backend/                   Spring Boot
     src/main/java/nl/sozpublishing/api/
       common/                errors, config, rate limit, storage, mail, localized text
       auth/ account/         sign-in, users, profile, privacy export and deletion
       catalogue/             books, genres, authors, previews, reviews, favourites
       content/               news, events, pages, contact messages, newsletter
       shop/                  quotes, orders, payments, stock, discounts, withdrawal
       publishing/            manuscripts, projects, phases, documents, notifications
       finance/               agreements, costs, sales ledger, royalties, invoices, reports
     src/main/resources/db/migration/   schema and reference data
     src/main/resources/db/demo/        demo data (own switch)
   frontend/                  Angular
     src/app/core/            language, theme, session, API clients, guards
     src/app/ui/              shared components
     src/app/public/ account/ writer/ admin/
     public/i18n/ or src/i18n/ nl.json ku.json ar.json en.json
   docker-compose.yml Caddyfile .env.example





## 6. Decisions already taken


Don't reopen these. Those marked ⚠ are Claude's defaults where the brief is unclear or contradicts
itself. They are listed in §17 for Mohammad, and each can be changed in one place.

ID        Decision                                                                                                 Where to
                                                                                                                   change it

D-01 ⚠    The fourth language is English. The brief says "four languages" three times but names three.             languages
          English fits the international ambition and the brief's own English menu names                           .ts and
                                                                                                                   soz.langu
                                                                                                                   ages

D-02 ⚠    Kurmanji is shown left-to-right. The brief asks for right-to-left, but it writes "Kurdî (kurmanji)" in   dir in
          Latin script, as the logo does ("Weşan") and as Nus House does. Latin text in a right-to-left page       languages
          puts full stops and brackets on the wrong side. If the client means Sorani or Kurmanji in Arabic         .ts
          script, set dir: 'rtl' and supply texts in that script

D-03 ⚠    English uses graphite as main colour. The brief gives colours for three languages only                   theme
                                                                                                                   tokens

D-04      The text pair is black + gold-beige everywhere: black on light, gold-beige on dark. White is             theme
          only a background. This meets "at most two of three" on every page                                       tokens

D-05      Gold-beige is never used for text on white: it can't be read (contrast about 1.4 : 1)                    —

D-06      Four roles: READER, WRITER, STAFF, OWNER. The client is OWNER. STAFF can do daily work and never         §11
          sees finance

D-07 ⚠    Writers see amounts, not percentages. The brief gives writers their royalties (6.1) and keeps            writer
          percentages for the administrator (7). So the portal shows copies sold, stock, royalty earned, paid      finance
          and open. It never shows costs, profit, the publisher's share or a percentage                            DTO

D-08      Prices are shown including VAT. Printed books: 9%. The rate is stored per book and copied to             admin, per
          each order line                                                                                          book

D-09      Fixed book price. Dutch law sets a fixed price for printed books in Dutch or Frisian. A book has a       admin, per
          fixed_price flag (on by default for Dutch). Discounts skip these books                                   book

D-10      Withdrawal button. Since June 2026 Dutch web shops must offer one. It is in the footer and in            §10
          every order, takes two steps, and sends a confirmation with date and time

D-11      Guests can order without an account. If they register later with the same confirmed email, their         —
          orders appear
ID          Decision                                                                                              Where to
                                                                                                                  change it

D-12        The quote is a web page with its own private link and a print layout, not a generated PDF.            —
            Browsers set Arabic correctly. PDF libraries often don't

D-13        Kurdish and Arabic interface texts are written by the AI and must be proofread by a native            §17
            speaker before launch

D-14        Demo data is kept, in db/demo, on in development and off by default in production                     env var
            (SOZ_DEMO_DATA). Otherwise real customers could pay for books that don't exist

D-15        iDEAL and Wero both stay available. iDEAL moves to Wero by the end of 2027 and Mollie handles         soz.payme
            the change, so the list of methods comes from Mollie or config, not from code                         nts.metho
                                                                                                                  ds

D-16        No customer data goes to Google Analytics before consent. Without consent it doesn't load at all      cookie
                                                                                                                  choice

D-17        The rate limiter lives in memory, per process. One API instance is enough for this site               —





## 7. Design system


Idea

A quiet printed page. The interface behaves like good book typography: wide margins, one strong
heading, rules thinner than a hair, and the main colour used as a book cloth: large flat areas, like the
cover of a bound book, with gold-beige lettering as if stamped on it. The open book in the logo's O is
the only ornament.

Tokens

Token                                 Kurdish                                  Dutch            Arabic         English

--cloth (main)                        #6B0000 (from the logo)                  #14284B          #0F3D2E        #6B0000

--cloth-deep (hover)                  #4F0000                                  #0C1A33          #092A1F        #4F0000


Same for all: --gold #E9DDB0, --ink #14110F, --paper #FFFFFF, --paper-warm #FAF7EE, --line = ink at 14%.
The colour is set by data-theme on <html>, from the active language.

English carries the Kurdish cloth (phase 30): --cloth #6B0000 and --cloth-deep #4F0000, so the English
site reads as the house reads. Dutch, Kurdish and Arabic keep their own cloth.

Two small accents, same for all: --sun #E0A526 and --leaf #1F5C3A. --sun is for a badge or a small
highlight and always carries ink on it; it is never text on paper, because it cannot be read there.
--leaf is the quiet second mark and always carries paper on it. Both live in :root in
src/styles/_tokens.scss and are handed to Bootstrap in _bootstrap-config.scss, so bg-sun and
text-leaf exist as ordinary utilities; no component writes a colour of its own.

Meaning is never carried by colour alone. Status and errors use an icon and words, in ink. This keeps
R2.3 true in the portals too.

Type

Use                  Latin and Kurdish                                                        Arabic

Headings             Bodoni Moda (close to the logo's letters)                                Amiri

Text                 Open Sans (as in the logo's subtitle)                                    Noto Naskh Arabic


All fonts must contain ş ç ê î û Ş Ç Ê Î Û. Body 17 px, line height 1.65 (Arabic 1.9). Reading width at
most 68 characters. No letter-spacing on Arabic: it breaks the joins. No italics in Arabic.

Rules

       Only logical properties: ms-*, me-*, ps-*, pe-*, start-*, end-*, text-start. No ml-, mr-, left-, right-,
       text-left. Arrows and the 3D book mirror in right-to-left. ISBN, phone numbers and prices stay
       left-to-right (dir="ltr" or <bdi>).
        User text in another language gets dir="auto" and its own lang: an Arabic title on the Dutch page
        must still read well.
        Animation: at most 400 ms, opacity and small movement only, off with prefers-reduced-motion.
        Components: header, footer, language switch, book cover, 3D book, book card, author card,
        section heading, button, field, select, table, status label, phase track, pager, empty state,
        dialog, toast, cookie choice, file upload.
        A book without a cover image gets a typographic cover made from its title, author and cloth
        colour, never a grey box.
        Every list has a loading, an empty and an error state. An empty state says what to do next.
        WCAG 2.2 AA: keyboard, visible focus, labels, contrast 4.5 : 1, targets of at least 24 px.
        Portals and admin use the same tokens with tighter spacing. They are tools: tables first, no
        decoration.



Admin frame (phase 34)

One frame for every admin screen: a cloth band across the top with the logo, who is signed in, a way
back to the site and sign out, and under it a column of grouped links down the reading edge. The work
itself stands on warm paper in white cards (.card), which is what makes a board of blocks readable.
Under a laptop the column folds into the band and opens from the hamburger; the page you are on keeps
its .is-here-side mark. A chart is a figure with a title, its unit, a tooltip per bar and the same
figures once more in a table only a screen reader reads; soz-bar-chart draws bars over time and
soz-donut-chart a ring with the words beside it. No charting library is added.


Links and hover (phase 30)

The whole hover language is written once in styles.css and never repeated in a component. Only
transform is animated, never font-size, width or margin, so nothing around a thing moves when it grows.
Growth starts at the reading edge (--grow-origin, mirrored in right-to-left), so nothing is cut off at
the edge of the screen and no page scrolls sideways.

       No link carries an underline, at rest or under the pointer.
       A link, a button, an icon button and a chip grow to scale(1.05) in 300 ms, ease-out, and shrink
       back just as slowly. The classes are .link, .btn, .btn-icon, .chip and .grow; .no-grow holds one
       still.
       A link inside running text (p a, dd a, .prose-soz a, .soz-table a, .link) does not grow: it is
       --cloth and semi-bold, --gold on cloth.
       A menu item is .menu-link: --cloth on a light ground, --gold on a dark one. The page you are on
       is marked by .is-here (weight and an inset bar below) in a row, and .is-here-side (weight, cloth
       and an inset bar at the reading edge) in a column.
       A book card or an author card is .media-card: the frame stays put and only the picture inside
       .media-shot grows, to scale(1.04) in 400 ms, behind a window that clips it, with the soft shadow
       of .card. The title only changes colour (.title-link).
       An icon inside a link or a button grows with it and is never given a scale of its own.
       Only on a device with a pointer: @media (hover: hover) and (pointer: fine), and off under
       prefers-reduced-motion. The focus outline of :focus-visible is untouched.

Icons (phase 30)

One component, soz-icon in ui/icon.ts, with Lucide outline geometry written out as plain paths: one
family, one stroke weight of 1.5, one grid of 24, always currentColor. No icon font, no library, and
nothing fetched from another website. Only the icons the site uses are in the file.

       Sizes: 16 in small text, 20 in a button or a menu, 24 in the header and a feature block.
       An icon next to a word is aria-hidden; a control with only an icon carries an aria-label of its
       own. Meaning is never carried by an icon alone.
       Arrows for back, next and more mirror in right-to-left (the MIRRORED set in icon.ts). A logo
       never mirrors, which is why the house marks are not in this file.
       Icons are put where they help: the header, the account panel, the actions on a button, the
       filters and views of the books page, the facts of a book, what the shop promises, contact, news
       and events, and the forms. Never one per heading or text line.
       The house marks live in ui/social.ts: Facebook, Instagram and WhatsApp as the official shapes,
       one filled path each, in round targets of 40 px — --gold on burgundy, --cloth on white — opened
       in a new tab with rel="noopener noreferrer". The three links are written there once and nowhere
       else. No other account is added, because Soz has given none.

## 8. Data model


PostgreSQL, all through Flyway. Conventions: id bigint identity, created_at and updated_at as
timestamptz, money as numeric(12,2), percentages as numeric(5,2), text statuses with a CHECK.
Everything a visitor can see in several languages is jsonb such as {"nl": "…", "ku": "…"}, so a new
language needs no migration. If a translation is missing, the order is: asked language → English →
Dutch → the first available.

Group        Tables                            Key points

Accounts     users, user_tokens,               Email unique without regard to case. role, enabled,
             SPRING_SESSION*                   email_verified_at, locale. Tokens stored as a SHA-256 hash with
                                               purpose, expiry and used_at

Catalogue    authors, genres, books,           authors.user_id links a writer account. books: slug, language, texts,
             book_authors, book_genres,        pages, size, binding, ISBN, price, sale price, vat_rate, fixed_price,
             book_preview_pages, reviews,      stock, status. One review per reader per book, shown after approval
             favourites

Files        stored_files                      Random storage name, original name, checked type, size, visibility
                                               PUBLIC or PRIVATE

Content      posts, pages, contact_messages,   posts.type: NEWS, PRESENTATION, SIGNING, CULTURE, FAIR, INTERVIEW.
             newsletter_subscribers,           Optional date, place, book, author
             campaigns

Shop         orders, order_items, payments,    A quote is an order in the state QUOTE, so both share the same lines and
             stock_movements,                  totals. An order line copies title, price and VAT rate. An order has a public
             discount_codes, shipping_rates,   number and a separate secret token
             withdrawals

Publishing   manuscripts, projects,            documents belong to a project or author. visible_to_author decides
             project_events, documents,        whether the writer sees it
             notifications

Finance      agreements, costs, sales,         sales is the ledger for every copy sold, on any channel. It is only added
             royalty_payouts, invoices,        to: a correction is a new row
             invoice_lines

System       mail_outbox, audit_log            Who changed what and when, for admin and finance actions


Constraints that must be in the database, not only in Java: stock can't go below zero, quantity
above zero, amounts not negative (except corrections in sales), rating 1–5, share 0–100, one active
agreement per author and book, unique order number, invoice number, slug, ISBN and payment id.
9. Money rules

   1. BigDecimal in Java and numeric in PostgreSQL. Never double or float. Money goes to the browser
      as a number with two decimals and the browser never calculates a total: it shows what the
      server sends.

   2. Round half up, to cents, per line, once. Totals are sums of rounded lines.

   3. price ex VAT = price incl. VAT ÷ (1 + rate ÷ 100).

   4. The server sets every price. The browser sends book ids, quantities, country and discount
      code. A price in a request is ignored.

   5. A sales row holds date, book, channel (WEBSHOP, BOOKSHOP, EVENT, OTHER), quantity, gross amount,
      VAT and net amount. A paid web order adds rows automatically. The owner enters other sales. A
     refund adds negative rows.

   6. Royalty earned up to a date, per agreement:

        Model                                 Formula

        PERCENT_OF_SALES                      net sales × share

        PERCENT_OF_PROFIT                     max(0, net sales − costs) × share

        FIXED_PER_COPY                        copies sold × amount


     royalty owed = max(0, earned − advance) − payouts. Royalty for a month = earned to the end of
     the month − earned to the end of the month before. Shipping income is never part of royalties.
     If terms change, the old agreement gets an end date and the new one counts only what
     happens from its own start date.

   7. Result for Soz per book = net sales − costs − royalty earned.

   8. Invoice numbers run without gaps per year (2027-0001), taken in the same transaction that saves
     the invoice. A sent invoice is never edited: it gets a credit invoice.

   9. Exports: CSV with ;, comma as decimal sign and a UTF-8 byte order mark, so that Dutch Excel
     opens Arabic and Kurdish names correctly. Cells that begin with =, +, - or @ in text columns are
     escaped (formula injection).

Worked example, use it to check the code. 100 copies at €21.80 incl. 9% VAT → €20.00 net each
→ net sales €2,000.00. Costs €1,200.00. Agreement: 50% of profit, €100.00 advance. Earned = (2,000
− 1,200) × 50% = €400.00. Owed = 400 − 100 = €300.00. Result for Soz = 2,000 − 1,200 − 400 =
€400.00.




## 10. Flows and states


Order

 QUOTE (valid 14 days)
   ↓
 PENDING_PAYMENT → PAID → PACKED → SHIPPED → DELIVERED
        ↓            ↓                 ↓         ↓
 CANCELLED / EXPIRED └──────────── REFUNDED ─────┘
       Quote first (R5.4). Cart → address and country → quote page: each book, shipping, discount,
       VAT included, total, valid for 14 days, can be printed or shared by link → "Order and pay". The
       order takes its lines from the quote. If a price changed after the quote was made, the quote still
       holds until its date. Stock isn't reserved by a quote.
       Placing an order lowers stock in one SQL statement (… SET stock = stock - n WHERE id = ? AND
       stock >= n). If it fails, nothing is saved and the visitor sees which book has too few copies.
       Cancelled, failed and expired orders give stock back once.
       Payment. Create the payment at Mollie → send the visitor to its page → the webhook tells us
       something changed → we ask Mollie for the status and never trust the webhook's content.
       Check amount, currency and order. Handling the same webhook twice changes nothing. The
       return page shows the order's status and doesn't set it.
       Order button text must say that ordering costs money: "Bestellen en betalen".
       Withdrawal (D-10). Step 1: order number and email. Step 2: check and confirm. Then save,
       mail a confirmation with date and time, and show it to the admin. The answer never reveals
       whether an order number exists for another email.

Book project (R6.1)

INTAKE → EDITING → DESIGN → AUTHOR_APPROVAL → PRINTING → PUBLICATION

Staff move a project forward or back with an optional note. Each move writes a project_event, a
notification in the portal and an email in the writer's language. In AUTHOR_APPROVAL the writer presses
"Approve" or "Ask for changes" with a comment. Printing can't start without approval, unless the
owner overrides it with a reason, which is logged.

Manuscript: RECEIVED → IN_REVIEW → ACCEPTED / DECLINED. Accepting can create a project. Newsletter:
sign up → confirmation mail → active. Every mail has a one-click unsubscribe link. Account: register →
confirm email → sign in. Forgotten password → link valid for 60 minutes, works once, ends all sessions.




## 11. Access


Area                                                                               Visito   READ   WRITE   STAF   OWNE
                                                                                   r        ER     R       F      R

Public site, cart, quote, order                                                    ✓        ✓      ✓       ✓      ✓

Order by secret link                                                               own      own    own     all    all
                                                                                   link

Profile, orders, favourites, reviews, export, deletion                             –        own    own     own    own

Writer portal: projects, sales, documents, royalties                               –        –      own     –      –

Admin: books, authors, orders, stock, projects, manuscripts, documents, content,   –        –      –       ✓      ✓
reviews, newsletter

Contracts (documents marked as contract)                                           –        –      own     –      ✓

Finance, agreements, percentages, invoices, exports                                –        –      –       –      ✓

Users and roles, audit log                                                         –        –      –       –      ✓


Rules:

       Closed by default. SecurityFilterChain ends in denyAll() for unknown API paths. Admin and
       finance also have @PreAuthorize on the class.
       Ownership is part of the query (WHERE id = :id AND user_id = :me), never an if after loading.
       Someone else's record gives 404.
         Why a session and not JWT: website and API share one domain, so a cookie is enough. Sign-
         out, a password change or a blocked account take effect immediately, and there is no token in
         the browser to steal.
         Cookie: HttpOnly, Secure, SameSite=Lax, new session id at sign-in. CSRF token on every changing
         request. The Mollie webhook is the only exception.
         Passwords: bcrypt cost 12, 10 to 72 bytes, not equal to the email. A failed sign-in gives one
         general message and takes the same time for unknown accounts.
         Registration can only create READER or WRITER. A new writer sees an empty portal until staff link
         the account to an author.
         The last active OWNER can't be removed, blocked or downgraded.
         First owner: created at startup from SOZ_OWNER_EMAIL and SOZ_OWNER_PASSWORD if there is no owner.
         No password is ever in the code.
         Rate limits per IP: sign-in 10 per 15 minutes (also per account), register, forgot, contact,
         manuscript and newsletter 5 per hour, orders and quotes 30 per hour. Behind the proxy, use the
         real client address and don't trust X-Forwarded-For from outside.
         Spam: hidden field, minimum time to fill in a form, and the rate limits. No CAPTCHA from
         Google.



12. API

Base path /api/v1. JSON. Errors are ProblemDetail with a stable code and fieldErrors. The frontend
translates the code. Lists are paged, with at most 100 per page.

Group         Endpoints

Public        GET /public/config, /public/home, /public/books, /public/books/{slug},
              /public/books/{slug}/preview/{page}, /public/genres, /public/authors, /public/authors/{slug},
              /public/posts, /public/posts/{slug}, /public/pages/{slug}, /public/files/{id}

Forms         POST /public/contact, /public/manuscripts (with file), /public/newsletter,
              /public/newsletter/confirm, /public/newsletter/unsubscribe

Shop          POST /public/quotes, POST /public/orders, GET /public/orders/{token} (quote and order), POST
              /public/orders/{token}/pay, POST /public/withdrawals, POST /webhooks/mollie

Sign-in       GET /auth/me, POST /auth/register, /auth/verify, /auth/login, /auth/logout, /auth/forgot,
              /auth/reset

Reader        /account/profile, /account/password, /account/orders, /account/favourites, /account/offers,
              /account/reviews, /account/export, DELETE /account

Writer        /writer/projects, /writer/projects/{id}/decision, /writer/sales, /writer/royalties,
              /writer/documents, /writer/documents/{id}/file, /writer/notifications

Admin         /admin/dashboard, /admin/books, /admin/authors, /admin/genres, /admin/orders, /admin/stock,
              /admin/projects, /admin/manuscripts, /admin/documents, /admin/posts, /admin/pages,
              /admin/messages, /admin/reviews, /admin/discounts, /admin/shipping, /admin/newsletter,
              /admin/withdrawals, /admin/files

Owner         /owner/users, /owner/audit, /owner/finance/overview, /owner/finance/books,
              /owner/finance/agreements, /owner/finance/costs, /owner/finance/sales,
              /owner/finance/royalties, /owner/finance/payouts, /owner/finance/invoices,
              /owner/finance/reports, /owner/finance/export


Outside the base path: /sitemap.xml, /robots.txt, /actuator/health.
13. Phases

RUN 1: make it (no testing)
Phase 0: Setup

   1. Create the layout from §5, .gitignore (build output, .env, uploads, IDE files), .editorconfig,
      README.md and CLAUDE.md.
   2. Put this file in the root and the brief in docs/brief/. Take the logo out of the brief.
   3. .env.example with names and explanations only. .claude/settings.json from §1.
   4. Work on branch soz/build.

Done when: the skeleton is committed and contains no secret.

Phase 1: Backend foundation

      Spring Boot project with web, security, validation, jdbc, flyway, postgresql, mail, actuator and
      spring-session-jdbc.
      Profiles dev and prod. All soz.* settings in validated @ConfigurationProperties records. prod refuses
      to start without the required values.
      common/: one exception handler with the error format of §12, LocalizedText, paging, rate limiter,
      file storage with type check on the first bytes, mail outbox, audit log.
      All SQL uses named parameters. Column names in sort come from a fixed list. UTC for
      timestamps, Europe/Amsterdam for showing dates and for month limits.

Done when: every shared part exists once, and features can use it without copying.

Phase 2: Database

      Flyway migrations for all tables in §8, with foreign keys, checks, unique constraints and indexes
      on every column that is filtered, joined or sorted.
      Reference data: genres, shipping rates (NL, Belgium and Germany, rest of the EU, world, all
      marked to confirm), pages.
      Demo data in db/demo: about 8 books in Kurdish, Arabic, Dutch and English, 5 authors, posts,
      projects in different phases, sales, costs and an agreement that matches the worked example in
      §9. Names are clearly invented and one text says it is demo content.
      Demo sign-ins for the four roles exist only with demo data and never in production.

Done when: §8 is fully covered by migrations.

Phase 3: Accounts and access

      Everything in §11: session sign-in, CSRF, roles, email confirmation, password reset, rate limits,
      first owner.
      Angular: session service, guards, sign-in, register, confirm, forgot and reset pages. A guard is
      only for comfort. The server decides.

Done when: every row of the table in §11 is enforced on the server.

Phase 4: Design system

Skill: anthropic-skills:frontend-design.
     Tokens, fonts and components from §7. The logo redrawn as SVG in one colour, so it works on
     every cloth colour.
     The 3D book in CSS only: cover, spine and pages. It turns with the mouse, touch or arrow keys,
     and stands still with reduced motion.

Done when: every component in §7 exists once and works in both reading directions.

Phase 5: Frontend shell and languages

     Routes under /:lang. / goes to the language of the browser, or Dutch. The switch keeps the
     visitor on the same page.
     languages.ts is the only list of languages: code, own name, direction, theme and locale.
     <html lang dir data-theme> is right in the first HTML from the server, so nothing jumps.
     All interface text in the four JSON files with the same keys. No visible text in templates. Dates
     and prices through Intl.
     Header with the eight menu items of R4.0, basket, account and language. Menu on small
     screens. Footer with contact, social links, legal pages, newsletter and withdrawal button.
     Form errors, API error codes, page titles and emails are translated too.

Done when: no text is hard-coded, and a fifth language would need one line and one file.

Phase 6: Public site and catalogue

     Home, books with search and filters in the URL, book page, authors, author page, services,
     publish with us, about, news and events, contact.
     Search ignores case and accents and works for Arabic, on title, author and ISBN.
     Preview: staff upload a PDF and choose which pages to show. The server makes images with a
     watermark. There is no address that returns the PDF or any other page.
     Manuscript form: name, email, phone, language, title, genre, summary, file (PDF, DOC, DOCX,
     ODT, at most 20 MB), consent. The file is private.
     Upcoming events first, past ones below. An event can link to a book and an author.

Done when: R1.x, R4.x, R5.1 and R5.2 are written.

Phase 7: Shop

     Basket in the browser (ids and quantities only), quote, order, payment, order page, withdrawal:
     exactly as §9 and §10.
     PaymentGateway with MollieGateway and TestGateway. The test gateway has its own local page with
     "paid", "failed" and "cancelled", and can't be created in prod.
     A scheduled job expires unpaid orders after 60 minutes and checks with Mollie before it does.
     Shipping per country and weight. Free shipping above an amount is a setting.
     The online store page shows what can be ordered now. The books page shows everything, also
     sold out and coming soon.

Done when: R5.3, R5.4 and D-10 are written.

Phase 8: Reader portal

     Overview, orders with shipping status and tracking link, favourites, offers, reviews, invitations,
     profile, password, mail choices.
     Export my data as JSON. Delete my account: personal data is removed, and orders stay without
     a link to the person as long as tax law requires.
Done when: R6.2 and R8.2 are written.

Phase 9: Writer portal

      Projects with the phase track of §10, history and notes meant for the writer. Approve or ask for
      changes.
      Sales per book and month, remaining stock, documents and contracts, royalty overview with the
      limits of D-07, notifications.

Done when: R6.1 is written and no writer endpoint returns a cost, a profit or a percentage.

Phase 10: Admin

      Dashboard: orders to send, low stock, new manuscripts, messages, reviews to check, projects
      per phase.
      Screens for everything in the STAFF row of §11. Texts have a tab per language and show which
      translations are missing.
      Adding a book takes one screen: texts, cover, price, stock, preview. Draft, published and coming
      soon.
      Stock changes only through a movement with a reason. Orders: change status, tracking code,
      refund.
      Users, roles and audit log for the owner.

Done when: R6.3 and R10.2 are written.

Phase 11: Finance

Skill: dataviz for charts.

      Overview for a chosen period: net sales, costs, royalties, result, open invoices, owed to authors.
      Per book: cost, income, author share, publisher share, stock, result (R7.7). Agreements with the
      three models of §9.
      Costs per project, manual sales, payouts, invoices with print layout, monthly and yearly reports,
      CSV exports.
      All calculations live in one class, RoyaltyCalculator, without database access, so it can be read
      and checked easily.

Done when: R7.1 to R7.8 are written, OWNER only.

Phase 12: Email, newsletter and marketing

      Mails in the reader's language: confirm email, reset, order received, paid, sent, refunded,
      withdrawal, manuscript received, phase change, contact confirmation, newsletter confirmation,
      campaign. New contact messages and manuscripts also go to SOZ_MAIL_TO.
      Sending through the outbox: after the transaction, with retries and a clear error for the admin.
      Newsletter with confirmed sign-up and three interests: new books, events, offers. A campaign
      goes only to people who agreed to that interest.
      Discount codes with a period, limit and percentage, skipping fixed-price books. Google Analytics
      with purchase events, only after consent.

Done when: R8.1, R8.3 and the mail part of R11.1 are written.
Phase 13: Legal and privacy

      Draft pages in Dutch first, then the other languages: terms, privacy statement, cookies, returns
      and shipping, payment and delivery, company details. Mark every unknown fact [TO CONFIRM]
      and show "concept" on the page until the owner publishes the final text.
      Consumer rules in the texts and the flow: 14 days to withdraw, total price before ordering, order
      confirmation on a durable medium, complaints, legal guarantee.
      The privacy statement names what is collected, why, on which legal basis, how long, who
      receives it (hosting, Mollie, mail, Google if allowed), the visitor's rights and the Autoriteit
      Persoonsgegevens.
      Marketing consent is separate, never ticked in advance, and stored with date and text version.
      docs/data-inventory.md: every column with personal data, its purpose and how long it stays. A
      nightly job removes expired tokens, old unpaid quotes and declined manuscripts after the set
      period.

Done when: R9.1 and R9.2 are written.

Phase 14: SEO

      Per page and language: title, description, canonical, hreflang for all languages plus x-default,
      Open Graph with an image.
      JSON-LD: Organization, Book with Offer, Person, Event, BreadcrumbList. Ratings only when real
      approved reviews exist.
      Sitemap from the database, robots.txt, readable addresses. Unknown books and pages return a
      real 404 from the server. Portals and order pages get noindex.

Done when: every public page has all of these.

Phase 15: Finish, and the first start

Now, and not before:

   1. Write Dockerfile for both parts (not running as root), docker-compose.yml, Caddyfile with HTTPS,
      compression, caching and security headers, docs/deploy.md and the backup script.
   2. Images with fixed sizes and lazy loading, portals and admin loaded only when opened, fonts
      preloaded.
   3. Build backend and frontend once. Fix all errors together, then build again until both pass.
   4. Start both on an empty database. Open the home page, one book and the admin once, to see
      that it starts.
   5. Fill in §14 and §15. Commit soz(phase 15): application made.
   6. Stop. Report to Mohammad in at most 15 lines: what is made, how to start it, the demo sign-
      ins, what isn't finished.

Done when: both builds pass and the application starts. Everything else is Run 2.



RUN 2: test it, secure it, launch it
Phase 16: Secrets

Skill: /security-review.
       Search the whole git history for password, secret, token, api_key, live_, jdbc: and BEGIN PRIVATE KEY.
       Use gitleaks if Docker is available.
       No secret in Java, TypeScript, the built bundle or the logs. Every value from the environment is
       described in .env.example.

Pass when: nothing secret is in the repo, its history or the browser.

Phase 17: Sign-in and roles

       Try each row of §11 with real sessions for visitor, reader, writer A, writer B, staff and owner.
       Sign-out, password change and blocking an account end a session at once. Reset links work
       once and expire.
       Cookie flags, CSRF refusal, rate limits, and the protection of the last owner.

Pass when: every cell of the table in §11 is confirmed.

Phase 18: Every endpoint

For every row of §14, with curl:

Case                                                       Expected

Right role, valid data                                     2xx with only the fields the screen needs

Not signed in / wrong role                                 401 / 403

Someone else's record                                      404

Missing, wrong or too long fields                          400 with fieldErrors

Extra fields (role, price, id, status)                     ignored

Unknown id / broken JSON / wrong content type              404 / 400 / 415

SQL and HTML in text fields                                stored as text, shown as text

Many calls to a public form                                429


Also: CORS refuses other origins, no stack trace in any error, no list without a limit.

Pass when: every row of §14 is filled in.

Phase 19: Hardening (OWASP Top 10)

       npm audit --omit=dev and a Maven check (osv-scanner or dependency-check). No high or critical
       issue stays open.
       Headers on every response: HSTS, CSP, nosniff, Referrer-Policy, Permissions-Policy, frame-
       ancestors 'none'.
       Production: no stack traces, no SQL log, no source maps, no dev tools, only /actuator/health, no
       Server version.
       Uploads: size, type by content, random name, outside the web folder, sent with Content-
       Disposition and nosniff.
       The database user owns only the soz database. The port isn't public.
       Security events in the audit log, without passwords, tokens or more personal data than needed.

Pass when: each OWASP item has one line in §16: covered, fixed, or open with a reason.

Phase 20: Data and money

Skill: data:sql-queries.
      Migrations run on an empty database, with and without demo data.
      Check the worked example of §9 on the screen and in the database. Check an advance, a
      refund, a fixed amount per copy and a book with a loss.
      SQL checks must return zero rows: orders without lines, paid orders without a payment, paid
      orders missing from sales, stock that doesn't equal the sum of its movements, totals that don't
      match their lines, gaps in invoice numbers.
      Ten orders at once for the last copy: exactly one succeeds. The same webhook five times: one
      payment, one set of sales rows.
      EXPLAIN on the main lists with 1,000 books and 10,000 orders. No N+1.

Pass when: all of this is true.

Phase 21: Code review and clean repo

Skills: /code-review high, then /simplify.

      Backend: thin controllers, SQL only in services, separate records for public, writer and admin
      answers, transactions on services, no mail or Mollie call inside a transaction.
      Frontend: ESLint, no any, no subscription left open, no logic in templates, API calls only in
      services.
      npx jscpd and npx knip. Remove duplicates, unused code, dependencies and translation keys. All
      four language files have the same keys.

Pass when: no medium or higher finding is open.

Phase 22: Layout

      Screenshots of every route in §15 in four languages at 1440, 768 and 390 px. Look at each
      one.
      Nothing cut off, overlapping or scrolling sideways. Right-to-left mirrored correctly, with ISBN,
      prices and phone numbers in the right order. ş ç ê î û in the right font.
      At most two text colours. The right cloth colour per language. The same logo everywhere.
      Keyboard through the whole order flow. axe without serious or critical issues.

Pass when: every route is clean at all three widths.

Phase 23: User flows

By hand in the browser. Flows 1 to 4 in all four languages:

   1. Find a book by language and genre, look inside, turn the 3D book, add it to the basket.
   2. Quote → order → test payment → confirmation mail → follow the order.
   3. Payment failed, cancelled, tried again. Sold out while in the basket.
   4. Send a manuscript. Contact form. Newsletter: sign up, confirm, unsubscribe.
   5. Reader: register, confirm, order, favourite, review, withdraw an order, export, delete account.
   6. Writer: a phase changes → mail and notification → approve → see sales, stock and royalties.
   7. Staff: add a book with cover and preview, send an order, publish an event. Finance is refused.
   8. Owner: agreement → sale → cost → royalty → payout → invoice → report → export opened in
      Excel.

Pass when: every flow works. Log each one in §16.
Phase 24: SEO and speed

      Check every public page on the built site: titles, descriptions, canonical, hreflang, one h1, JSON-
      LD, sitemap, 404 status.
      Lighthouse on home, books, one book and publish: phone ≥ 85 and desktop ≥ 95 for
      performance, 100 for SEO, ≥ 95 for accessibility and best practices. LCP under 2.5 s, CLS under
      0.1.
      Public lists under 300 ms with the data from Phase 20.

Pass when: targets are met, or the reason for each miss is logged.

Phase 25: CI

      GitHub Actions: backend build, frontend lint and build, equal translation keys, npm audit, gitleaks.
      Dependabot for npm, Maven and Actions.

Pass when: the files are valid. Mohammad runs them after pushing.

Phase 26: Deployment, backup, rollback

Skill: /engineering:deploy-checklist.

      Build and start the whole stack with Docker Compose from a fresh clone, using only
      docs/deploy.md.
      Backup every night of the database and the uploads, kept 30 days, with a copy outside the
      server. Restore one and compare row counts.
      Go back to the previous version once, and write down what to do when a migration has already
      run.
      Existing mail: when the domain moves to the new server, change only the A and AAAA
      records. Leave the MX records alone, or info@sozpublishing.nl stops working. Add SPF, DKIM
      and DMARC for the sending service without removing what is there.
      The client is the owner of the server, the domain, the Mollie account and the Google account.
      Write the handover in docs/deploy.md.

Pass when: start, restore and rollback were all practised.

Phase 27: Attack it

Only localhost. Mohammad owns this application and authorises this. Fix every success and try again.
Write it down in docs/pentest-report.md.

      Look around: /.env, /.git, *.map, /actuator/*, comments and addresses in the bundle.
      Addresses: other ids everywhere, ../ and encoded forms, //, other HTTP methods, extra
      parameters, open redirects after sign-in.
      Sessions: old session after sign-out, session fixation, missing CSRF token, guessing passwords
      with a changed X-Forwarded-For, finding out which emails exist.
      Reset and secret links: guessing, using twice, using expired ones, a false Host header in the
      mail link.
      Injection: SQL in every field and in sort, scripts in names, reviews, messages, posts and file
      names, line breaks in mail fields, formulas in CSV.
      Shop: own price, negative or huge quantity, someone else's quote, a used discount code, a
      false webhook, a payment for another order, an order paid with too little.
      Files: a script called .pdf, a huge file, a zip bomb in DOCX, reading a private file or a hidden
      preview page.
      Roles: staff asking for finance, a writer asking for another writer's royalties, registering as OWNER.

Pass when: every attack was tried, and every finding is fixed and tried again.

Phase 28: Final audit and report

Skill: /production-readiness-audit.

   1. Go through §4 line by line: is every R-number true? List those that aren't.
   2. Both builds once more. Complete §16, §17 and §18, and calculate the percentage.
   3. Commit soz: final report.
   4. Report: GO or NO-GO, percentage, one line per phase, open R-numbers, and §17 with launch
      blockers first.

Ship when: readiness ≥ 90%, every             🔴 item is ticked, Mohammad has tested the application himself,
and every blocker in §17 is done.




## 14. Endpoint inventory (filled in Phase 15, checked in Phase 18)

162 endpoints. Access is the rule the chain applies: the paths nobody listed end in `denyAll()`.
Checked in Phase 18 on 24 December 2026, against the application running on this laptop with
the demo data. Every mark comes from a request that was really sent; the log of 1132 requests
is the table below's only source.

`✓` the case was tried and the answer was the one the rule asks for. `n/a` the case cannot
arise here: no session needed, no role to get wrong, no record of someone else in the address,
nothing to send wrongly, no id to make up, or no rate limit on this address. `–` not tried.
The `Extra fields` column was tried on the six addresses where `role`, `price`, `id`, `status`
or `stock` could do harm; everywhere else the same one setting decides (Jackson drops a field
the record does not have), and that was not tried address by address.

| Method | Path | Access | OK | 401 | 403 | Other's record | 400 | Extra fields | 404 | 429 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/account/delete` | signed in, own record only | ✓ | ✓ | n/a | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/account/export` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/account/favourites` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| DELETE | `/api/v1/account/favourites/{bookId}` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/account/favourites/{bookId}` | signed in, own record only | ✓ | ✓ | n/a | ✓ | n/a | – | ✓ | n/a |
| GET | `/api/v1/account/invitations` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| PUT | `/api/v1/account/mail-choices` | signed in, own record only | ✓ | ✓ | n/a | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/account/offers` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/account/orders` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/account/orders/{number}` | signed in, own record only | ✓ | ✓ | n/a | ✓ | n/a | – | n/a | n/a |
| GET | `/api/v1/account/overview` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/account/password` | signed in, own record only | ✓ | ✓ | n/a | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/account/profile` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| PUT | `/api/v1/account/profile` | signed in, own record only | ✓ | ✓ | n/a | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/account/reviews` | signed in, own record only | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/account/reviews` | signed in, own record only | ✓ | ✓ | n/a | n/a | ✓ | ✓ | n/a | ✓ |
| DELETE | `/api/v1/account/reviews/{id}` | signed in, own record only | ✓ | ✓ | n/a | ✓ | n/a | – | n/a | n/a |
| GET | `/api/v1/admin/authors` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/authors` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/authors/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| PUT | `/api/v1/admin/authors/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/books` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/books` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/books/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| PUT | `/api/v1/admin/books/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | ✓ | ✓ | n/a |
| POST | `/api/v1/admin/books/{id}/preview` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/campaigns` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/campaigns` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/campaigns/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| PUT | `/api/v1/admin/campaigns/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/admin/campaigns/{id}/send` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/admin/dashboard` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/admin/discounts` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/discounts` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| PUT | `/api/v1/admin/discounts/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/documents` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/documents` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/admin/documents/{id}/visibility` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/files` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/files/documents` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/files/images` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/files/pdf` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/admin/files/{id}/content` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/genres` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/genres` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| PUT | `/api/v1/admin/genres/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/mail` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/mail/{id}/retry` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/admin/manuscripts` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/manuscripts/{id}/decision` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/messages` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/messages/{id}/handled` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/admin/newsletter` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/newsletter/{id}/unsubscribe` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/admin/orders` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/admin/orders/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/admin/orders/{id}/refund` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| POST | `/api/v1/admin/orders/{id}/status` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/admin/orders/{id}/tracking` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/pages` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/pages` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/pages/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| PUT | `/api/v1/admin/pages/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/posts` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/posts` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/posts/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| PUT | `/api/v1/admin/posts/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/projects` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/projects` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/projects/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| PUT | `/api/v1/admin/projects/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/admin/projects/{id}/notes` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/admin/projects/{id}/phase` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/reviews` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/reviews/{id}/decision` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/shipping` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/shipping` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| PUT | `/api/v1/admin/shipping/{id}` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/admin/stock` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/admin/stock/movements` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/stock/movements` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/admin/withdrawals` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/admin/withdrawals/{id}/handled` | STAFF or OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| POST | `/api/v1/auth/forgot` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | ✓ |
| POST | `/api/v1/auth/login` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | ✓ |
| POST | `/api/v1/auth/logout` | signed in | ✓ | ✓ | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/auth/me` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/auth/register` | everyone | ✓ | n/a | n/a | n/a | ✓ | ✓ | n/a | ✓ |
| POST | `/api/v1/auth/reset` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/auth/verify` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/audit` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/owner/audit/actions` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/owner/finance/agreements` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/owner/finance/agreements` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/owner/finance/agreements/{id}/end` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/owner/finance/authors-owed` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/owner/finance/books/{id}` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/owner/finance/costs` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/owner/finance/costs` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| PUT | `/api/v1/owner/finance/costs/{id}` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| GET | `/api/v1/owner/finance/exports/costs` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/exports/invoices` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/owner/finance/exports/royalties` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/owner/finance/exports/sales` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/exports/years/{year}` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/invoices` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/owner/finance/invoices` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/invoices/{id}` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/owner/finance/invoices/{id}/credit` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| POST | `/api/v1/owner/finance/invoices/{id}/payments` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/owner/finance/invoices/{id}/sent` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/owner/finance/overview` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/payouts` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/owner/finance/payouts` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/sales` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/owner/finance/sales` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/finance/years/{year}` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/owner/users` | OWNER | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/owner/users/{id}/enabled` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/owner/users/{id}/role` | OWNER | ✓ | ✓ | ✓ | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/public/manuscripts` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | ✓ |
| GET | `/api/v1/public/authors` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/public/authors/{slug}` | everyone | ✓ | n/a | n/a | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/public/books` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/public/books/{slug}` | everyone | ✓ | n/a | n/a | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/public/books/{slug}/preview/{page}` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/public/cart/price` | everyone | ✓ | n/a | n/a | n/a | ✓ | ✓ | n/a | n/a |
| GET | `/api/v1/public/config` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/public/contact` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | ✓ |
| GET | `/api/v1/public/files/{id}` | everyone | ✓ | n/a | n/a | ✓ | ✓ | – | ✓ | n/a |
| GET | `/api/v1/public/genres` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/public/home` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/public/newsletter` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | ✓ |
| POST | `/api/v1/public/newsletter/confirm` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | n/a |
| POST | `/api/v1/public/newsletter/unsubscribe` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | n/a |
| GET | `/api/v1/public/orders/{token}` | everyone | ✓ | n/a | n/a | ✓ | n/a | – | ✓ | n/a |
| POST | `/api/v1/public/orders/{token}/pay` | everyone | ✓ | n/a | n/a | n/a | n/a | – | ✓ | ✓ |
| GET | `/api/v1/public/pages/{slug}` | everyone | ✓ | n/a | n/a | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/public/posts` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/public/posts/{slug}` | everyone | ✓ | n/a | n/a | n/a | n/a | – | ✓ | n/a |
| POST | `/api/v1/public/quotes` | everyone | ✓ | n/a | n/a | n/a | ✓ | ✓ | n/a | ✓ |
| GET | `/api/v1/public/quotes/{token}` | everyone | ✓ | n/a | n/a | ✓ | n/a | – | ✓ | n/a |
| POST | `/api/v1/public/quotes/{token}/order` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | ✓ | ✓ |
| GET | `/api/v1/public/shipping-rates` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/public/test-payments/{paymentId}` | everyone | ✓ | n/a | n/a | n/a | n/a | – | ✓ | n/a |
| POST | `/api/v1/public/test-payments/{paymentId}` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | ✓ | n/a |
| POST | `/api/v1/public/withdrawals` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | ✓ |
| POST | `/api/v1/public/withdrawals/check` | everyone | ✓ | n/a | n/a | n/a | ✓ | – | n/a | ✓ |
| POST | `/api/v1/webhooks/payments` | the payment provider (no session, no CSRF) | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/writer/documents` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/writer/documents/{id}/file` | WRITER, own books only | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | n/a |
| GET | `/api/v1/writer/notifications` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/writer/notifications/read` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| POST | `/api/v1/writer/notifications/{id}/read` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | ✓ | n/a |
| GET | `/api/v1/writer/overview` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/writer/projects` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/writer/projects/{id}` | WRITER, own books only | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | n/a |
| POST | `/api/v1/writer/projects/{id}/decision` | WRITER, own books only | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | n/a |
| GET | `/api/v1/writer/royalties` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/api/v1/writer/sales` | WRITER, own books only | ✓ | ✓ | ✓ | n/a | n/a | – | n/a | n/a |
| GET | `/robots.txt` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |
| GET | `/sitemap.xml` | everyone | ✓ | n/a | n/a | n/a | n/a | – | n/a | n/a |


## 15. Route inventory (filled in Phase 15, checked in Phases 22, 23

and 24)

Every route exists under /nl, /ku, /ar and /en; `:lang` is that one segment. 77 routes, each one
its own lazy piece. "Rendered" is where the first page is made: on the server for everything a
visitor or a search engine may see, in the browser for everything personal (§5, Phase 5).
A dash means Phases 22, 23 and 24 have not checked that column yet (Run 1).

| Route | Access | Rendered | 1440 | 768 | 390 | SEO | Flow |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/:lang` | everyone | server | – | – | – | – | – |
| `/:lang/books` | everyone | server | – | – | – | – | – |
| `/:lang/books/:slug` | everyone | server | – | – | – | – | – |
| `/:lang/authors` | everyone | server | – | – | – | – | – |
| `/:lang/authors/:slug` | everyone | server | – | – | – | – | – |
| `/:lang/publish` | everyone | server | – | – | – | – | – |
| `/:lang/about` | everyone | server | – | – | – | – | – |
| `/:lang/news` | everyone | server | – | – | – | – | – |
| `/:lang/news/:slug` | everyone | server | – | – | – | – | – |
| `/:lang/contact` | everyone | server | – | – | – | – | – |
| `/:lang/pages/:slug` | everyone | server | – | – | – | – | – |
| `/:lang/newsletter/confirm` | everyone | browser | – | – | – | – | – |
| `/:lang/newsletter/unsubscribe` | everyone | browser | – | – | – | – | – |
| `/:lang/store` | everyone | server | – | – | – | – | – |
| `/:lang/cart` | everyone | browser | – | – | – | – | – |
| `/:lang/checkout` | everyone | browser | – | – | – | – | – |
| `/:lang/quote/:token` | everyone | browser | – | – | – | – | – |
| `/:lang/order/:token` | everyone | browser | – | – | – | – | – |
| `/:lang/withdrawal` | everyone | server | – | – | – | – | – |
| `/:lang/test-payment/:paymentId` | everyone | browser | – | – | – | – | – |
| `/:lang/account/login` | everyone | browser | – | – | – | – | – |
| `/:lang/account/register` | everyone | browser | – | – | – | – | – |
| `/:lang/account/verify` | everyone | browser | – | – | – | – | – |
| `/:lang/account/forgot` | everyone | browser | – | – | – | – | – |
| `/:lang/account/reset` | everyone | browser | – | – | – | – | – |
| `/:lang/account` | signed in | browser | – | – | – | – | – |
| `/:lang/account/orders` | signed in | browser | – | – | – | – | – |
| `/:lang/account/favourites` | signed in | browser | – | – | – | – | – |
| `/:lang/account/offers` | signed in | browser | – | – | – | – | – |
| `/:lang/account/reviews` | signed in | browser | – | – | – | – | – |
| `/:lang/account/invitations` | signed in | browser | – | – | – | – | – |
| `/:lang/account/profile` | signed in | browser | – | – | – | – | – |
| `/:lang/writer` | WRITER | browser | – | – | – | – | – |
| `/:lang/writer/projects` | WRITER | browser | – | – | – | – | – |
| `/:lang/writer/projects/:id` | WRITER | browser | – | – | – | – | – |
| `/:lang/writer/sales` | WRITER | browser | – | – | – | – | – |
| `/:lang/writer/royalties` | WRITER | browser | – | – | – | – | – |
| `/:lang/writer/documents` | WRITER | browser | – | – | – | – | – |
| `/:lang/writer/notifications` | WRITER | browser | – | – | – | – | – |
| `/:lang/admin` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/orders` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/orders/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/stock` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/discounts` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/shipping` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/withdrawals` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/books` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/books/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/authors` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/authors/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/genres` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/reviews` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/projects` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/projects/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/manuscripts` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/documents` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/posts` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/posts/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/pages` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/pages/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/messages` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/newsletter` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/campaigns` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/campaigns/:id` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/mail` | STAFF or OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/books/:id` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/agreements` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/costs` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/sales` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/payouts` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/invoices` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/invoices/:id` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/finance/reports` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/users` | OWNER | browser | – | – | – | – | – |
| `/:lang/admin/audit` | OWNER | browser | – | – | – | – | – |
| `/:lang/**` | everyone | server | – | – | – | – | – |

## 16. Log (Claude writes this during the run)

Status: not started, in progress, made (Run 1, not tested), passed, passed with open items, blocked.

| Phase | Date | Status | Notes and doubts |
| --- | --- | --- | --- |
| 0 Setup | 2026-12-24 | made | Repo layout, SOZ-INSTRUCTIONS.md (full PDF text), CLAUDE.md, README, .gitignore, .editorconfig, .env.example, .claude/settings.json, brief + logo copied to docs/brief/. Branch soz/build. §16 said backend/pom.xml and V1__schema.sql already existed; they did not, so they are made in Phases 1 and 2. |
| 1 Backend foundation | 2026-12-24 | made | pom.xml (Spring Boot 4.2, Java 21), SozApplication, validated SozProperties + ProductionStartupCheck, one ProblemDetail error handler with stable codes, LocalizedText with fallback chain, Json/SortColumns helpers, paging, in-memory rate limiter with trusted-proxy client address, FileStorage with byte sniffing, mail outbox + sender, audit log, CORS/time/Jackson config, application.yml for dev and prod. Never built (Run 1). |
| 2 Database | 2026-12-24 | made | V1__schema.sql with all 38 tables of §8 (foreign keys, CHECKs, unique and partial indexes, pg_trgm index for search, Spring Session tables), V2__reference_data.sql (10 genres, 12 shipping rates all marked to_confirm). Demo data is db/demo/demo-data.sql, loaded by DemoDataLoader when SOZ_DEMO_DATA=true instead of by Flyway, so switching it off in production never breaks Flyway validation; it is idempotent and sets the demo passwords with the real encoder. Book 1 carries the worked example of §9 exactly. Legal pages come with their text in Phase 13 (V3). Never run (Run 1). |
| 3 Accounts and access | 2026-12-24 | made | Server side complete: SecurityConfig closed by default (denyAll last, CSRF cookie token, Mollie webhook the only exception, session fixation change, security headers), bcrypt cost 12, SozPrincipal in the server session, SessionService that ends every session of an account at once, UserRepository, TokenService with SHA-256 hashed one-use links, AuthService (register with spam trap and equal-time failures, verify, login, logout, forgot, reset, change password), AuthController, OwnerBootstrap from SOZ_OWNER_EMAIL/PASSWORD, nightly token cleanup, mail texts in four languages. The Angular session service, guards and the sign-in, register, verify, forgot and reset pages are written in Phase 5, where the frontend shell is made - before that there is no Angular project to put them in. |
| 4 Design system | 2026-12-24 | made | Angular 22 scaffold (standalone, zoneless, SSR, Tailwind 4 through postcss, strict TypeScript), styles.css with the tokens of §7 (cloth per language on data-theme, gold/ink/paper, Bodoni Moda + Open Sans + Amiri + Noto Naskh Arabic self-hosted in full so ş ç ê î û are present, 17px/1.65, Arabic 1.9 without letter-spacing or italics, 68-character measure, one entrance animation, print layout). Components: logo redrawn as SVG in one colour, button, field, select, section heading, book cover with typographic fallback, CSS-only 3D book (mouse, touch, arrow keys, mirrored in RTL, still with reduced motion), book card, author card, status label with mark and word, phase track, pager, loading/empty/error states, dialog on native <dialog>, toasts, file upload, cookie choice with consent service. Header, footer and language switch are made in Phase 5 with the shell they belong to, because they need the routes and the translations. |
| 5 Shell and languages | 2026-12-24 | made | languages.ts is the only list of languages (code, own name, direction, theme, locale); Transloco 8 with one flat JSON file per language in public/i18n, added through a helper that writes all four at once so the keys can never drift apart. Routes live under /:lang with a guard that refuses an unknown language and sets <html lang dir data-theme>; / redirects to the browser language (Accept-Language on the server) or Dutch. Header with the eight menu items of R4.0, basket count, account and language switch that keeps the visitor on the same page; footer with contact, social links, legal pages, newsletter and the withdrawal button. Core: api service with ProblemDetail mapping, session service, guards, cart (ids and quantities only), SEO service (title, description, canonical, hreflang, Open Graph, JSON-LD slot), Intl formatting. SSR server with public pages server-rendered and account/writer/admin/cart/checkout in the browser. The Phase 3 frontend is here too: sign-in, register, confirm, forgot and reset pages. 124 translation keys in four languages so far. |
| 6 Public site and catalogue | 2026-12-24 | made | Public backend: catalogue search (case, accents and Arabic normalised; title, author, ISBN), book, authors, genres, posts, pages, home, config, contact, manuscript. PreviewService renders chosen PDF pages to watermarked PNGs with PDFBox; no address returns the PDF. Public frontend: home, books (every filter in the URL), book (3D cover, look inside, basket), authors, author, publish with us (services, seven steps, three packages, manuscript form), about, news and events (upcoming first), news item, contact, written pages with a draft banner. Services live inside the publish page, because the menu of R4.0 has no services item. 217 new translation keys in all four languages (341 each). Nothing built or started yet. |
| 7 Shop | 2026-12-24 | made | Quote first (R5.4, D-12): POST /public/cart/price prices a basket without saving, POST /public/quotes saves one with a number, a secret link and a 14-day date; the quote page prints and can be shared. Ordering lowers stock in one statement per book and names the book when there are too few copies; a failed, cancelled or expired order gives the copies back once. PaymentGateway with MollieGateway and a TestGateway that is not a bean in prod, plus its own local page. The webhook body is never trusted: we ask the provider and check amount, currency and order before anything counts as paid; the same message twice changes nothing. A paid order writes the sales rows. Scheduled job closes overdue payments after asking the provider first; passed quotes are marked, never deleted. Withdrawal in two steps (D-10), answer reveals nothing about another email. Guest orders attach to an account when the same address is confirmed (D-11). Money only through Money.java: half up, per line, once. Shipping VAT at the highest rate in the order, noted in section 17. Frontend: store, basket, details, quote, order, withdrawal and the test-payment page. V3 adds the order-number sequence. 132 new keys in four languages (473 each). |
| 8 Reader portal | 2026-12-24 | made | Reader portal: account package (requests, DTOs, repository with every query bound to :me, service, controller) and the Angular portal (overview, orders, favourites, offers, reviews, invitations, profile). Favourite button and review form on the book page; a review needs a paid order for that book. Data export as JSON; account deletion anonymises and keeps orders for the bookkeeping, address kept 7 years. 549 translation keys per language. |
| 9 Writer portal | 2026-12-24 | made | Writer portal: shared finance core (Money moved to common/money, Agreement, SalesTotals, RoyaltyCalculator with the three models of 9.6, RoyaltyRepository, RoyaltyService with earned/owed and royalty per month on day-exact agreement boundaries), publishing/ProjectPhases and NotificationService, and the writer package (repository bound to the author of the signed-in account, service, controller, mails). Screens: overview, my books with the phase track, project with history, documents and the approve / ask-for-changes answer, sales per book and month, royalties, documents, notifications. D-07 checked: no writer endpoint returns a cost, a profit, a share or a percentage; the phase progress field is called progress. 646 translation keys per language, 37 mail keys. |
| 10 Admin | 2026-12-24 | made | Admin and owner: dashboard with the work counts, books in one screen, stock only through movements, orders with status, tracking and refund, discounts, shipping, withdrawals, projects with the phase move and the owner print override, manuscripts, documents, news and events, written pages, messages, reviews, newsletter, users and roles, audit log. 272 translation keys added, 950 per language. |
| 11 Finance | 2026-12-24 | made | Finance for the owner: period overview with charts, per-book result (R7.7), agreements in the three models of 9.6, costs per book and project, manual sales and corrections, payouts with what each writer is owed, invoices with a gapless number per year, a print layout and credit invoices, the yearly report, and CSV exports with semicolon, comma decimal and byte order mark. 130 translation keys added, 1080 per language. |
| 12 Email and marketing | 2026-12-24 | made | newsletter with confirmed sign-up, three interests, campaigns per interest, outbox screen with retry, Google Analytics after consent with a purchase event |
| 13 Legal and privacy | 2026-12-24 | made | six draft legal pages in four languages with [TO CONFIRM] and a concept mark, consumer rules in the texts and in the flow, docs/data-inventory.md, nightly retention job, cookie choice resettable |
| 14 SEO | 2026-12-24 | made | title, description, canonical, hreflang with x-default and Open Graph per page and language, JSON-LD for Organization, Book, Person, Event and BreadcrumbList, sitemap and robots.txt from the database, a real 404 from the SSR server, noindex on the portals |
| 15 Finish and first start | 2026-12-24 | made | Dockerfile for both parts (neither runs as root), docker-compose.yml with a health check before the renderer starts, Caddyfile with HTTPS, compression, caching and the security headers, docs/deploy.md, scripts/backup.sh. Fonts self-hosted from public/fonts with the two first-screen faces preloaded; every image has a width, a height and a loading hint; all 77 routes were already lazy. **Both builds pass.** The frontend needed: the bootstrap context in main.server.ts (NG0401), allowedHosts, an absolute API origin for rendering, a guard so the renderer never answers /api itself, and an error handler on the two calls that may fail without breaking a page. The backend needed the move to Jackson 3, JsonMapperBuilderCustomizer, PathPatternRequestMatcher, getParameterValidationResults and one record field order. §14 and §15 filled: 162 endpoints, 77 routes. **Started, and now really started**: a user-space PostgreSQL 17.12 (no sudo, nothing added to the repository) made the first start possible after all. Six things stopped it, all fixed: Spring Boot 4 keeps the Session, RestClient and Flyway auto-configuration in separate modules, so three starters were missing; Spring Session tried to create tables Flyway owns; the PostgreSQL driver cannot bind an Instant (now SqlTime, UTC, so no machine time zone can move a moment); the demo data must load before the owner bootstrap because it carries fixed ids; and 23 nullable filters needed CAST(:x AS text/bigint) before PostgreSQL could infer their type. All four migrations applied to an empty database, the demo data loaded, /actuator/health 200. |
| 16 Secrets | 2026-12-24 | passed | Nothing secret in the working tree or in the whole git history: no secret-looking assignment in Java, TypeScript, YAML, SQL or JSON, no live_ key, no private key, no credentials inside a jdbc URL, and .env was never committed (only .env.example). The built bundle matches password/secret/mollie only in field names and translation keys, never a value; the API log prints no password. Seven environment values were used by application.yml but not described (SOZ_API_PORT, SOZ_COOKIE_SECURE, SOZ_MAIL_AUTH, SOZ_MAIL_ENABLED and the three SOZ_RETENTION_* periods): all seven are in .env.example now, so every value from the environment is described. Known and intended: the four demo account passwords are in DemoDataLoader, because demo data needs them; they are never created in production, where SOZ_DEMO_DATA is false. |
| 17 Sign-in and roles | 2026-12-24 | passed with fixes | Every cell of §11 confirmed with real sessions for visitor, reader, writer, staff and owner: public 200 for all, account own-only (401 for a visitor), writer portal WRITER-only (403 for reader, staff and owner), admin STAFF+OWNER, finance and users and audit OWNER-only. Session cookie SOZSESSION is HttpOnly and SameSite=Lax (Secure comes from the prod profile), a new id at sign-in, sign-out gives 401 at once, a password change ends every session of that account and the old password stops working, blocking ends the session and refuses the next sign-in. Reset links work exactly once: a second use, a made-up token and an expired one all answer the same auth.token.invalid, and only a 64-character hash is stored. Rate limits confirmed: sign-in 10 per 15 minutes (it locked me out mid-test), the public forms 5 per hour. Honeypot refuses a filled website field; CORS refuses another origin (403); a wrong field gives 400 with fieldErrors. Five bugs fixed, two of them critical: (1) no GET ever set the XSRF-TOKEN cookie, so the first sign-in, registration, contact message or newsletter sign-up of every visit was refused with 403 - CsrfCookieFilter now writes it on every answer; (2) no MessageSource bean existed, so every mail in the application failed on a missing key - MailTextsConfig makes it; (3) a literal % in SQL that was then handed to String.formatted threw UnknownFormatConversionException, so the admin book, order and user lists all answered 500 - the wildcards are a bound parameter now; (4) account favourites asked for a column ba.position that does not exist (it is sort_order); (5) a 429 carried the wait only in the body, not in the Retry-After header. Not checked: a spoofed X-Forwarded-For against the rate limit (Phase 27) and the sign-in timing for unknown accounts (the code hashes a dummy on purpose). |
| 18 Every endpoint | 2026-12-24 | passed with fixes | Every one of the 162 endpoints of §14 was reached with a real request from the right role; the table is filled only from the log of 1132 requests in measured.tsv, and every endpoint now has a measured 2xx. Measured per case: 83 GETs 200; every session-bound address 401 for a visitor (250 requests); every role-bound address 403 for the wrong role (214); an unknown id, slug or token 404 with a sound body (99); an empty body 400 on 56 of 60 write addresses (the other four answer for their state: already handled, already refunded); a non-numeric id 400 on all 15 addresses with {id} or {year}; a missing period 400 on the five finance reports; the limit driven to its refusal on 12 addresses (sign-in 10 per 15 minutes, forms 5 per hour, shop 30 per hour). Extra fields proved harmless in the database on the six addresses where they could do harm: the catalogue price stands (quote total 23.45 from a sent 1.00), role OWNER at registration 400, enabled and id and emailVerifiedAt dropped, a review sent as APPROVED stored PENDING, stock 9999 in a book form left stock 25. Uploads: HTML renamed .pdf and an .exe both refused, a real PDF accepted, the watermarked preview served page by page and page 4 a 404. Money re-measured end to end: cart 2x18.50 + 4.95 = 41.95 with 3.47 VAT, paid order 32 to 30 in stock and a sale row of 37.00/3.06/33.94, a failed payment cancelled and released the stock, a refund restored it with a negative correction row, a sold-out book priced a quote but refused the order 409. Thirteen faults found and fixed, two of them 500s: an Instant bound straight into SQL on the public withdrawal form, and a JSON body sent to an upload address (now 415); an empty profile form wiped the reader's name, phone and address (now 400); DELETE /account/reviews/{id} answered 204 for someone else's review, favourites 409 for an unknown book, notifications 200 for an unknown notice, invoices and campaigns and the book preview 409 or 400 for an unknown id (all 404 now); the review limit was declared but never applied (5 pass, the 6th 429); staff lists and the sitemap had no limit (500 and 10000 now); a basket heavier than every shipping rate said the country was not served (new code shop.shipping.too.heavy in four languages). Demo data restored after the tests: the reader's password, profile, review and favourite are as they were, the throwaway account used for the password, sign-out and deletion cases was deleted by the application itself (row 11 anonymised to removed-11@soz.invalid). Not tested: the refund asks no money back at the provider (the PaymentGateway interface has only create and status), so the money itself is still moved by hand in Mollie - §17. |
| 19 Hardening | 2026-12-24 | passed with fixes | OWASP Top 10, one line each, all measured against the running application. A01 access control: covered - the §11 matrix per role (Phase 17), 250 answers of 401 and 214 of 403 (Phase 18), someone else's record 404, every /actuator address but health 403 even for the owner, and /api/v1/public/../etc/passwd 401. A02 cryptography: covered - bcrypt cost 12 on all 11 rows, reset and verify links stored as a 64-character hash, SOZSESSION HttpOnly and SameSite=Lax (Secure in the prod profile), HSTS from Caddy for a year. A03 injection: covered - named parameters everywhere, the sort column from an allow-list (four injections including 'id; DROP TABLE users--' all 400, the users table intact), payload text stored verbatim, no innerHTML in the frontend, a policy without unsafe-inline. A04 insecure design: covered - the server sets every price, a limit on every form, a honeypot, one-use links, ownership inside the query, the test gateway refused in production. A05 misconfiguration: FIXED - Spring Security's own fallback account, a user named 'user' with a password printed at every start, is switched off (UserDetailsServiceAutoConfiguration excluded; it could not be used, the chain has no basic auth, but it should not exist); mail text no longer goes to the log. Covered: no stack traces (include-stacktrace and include-message never), no SQL logging, no source map in dist (0 files), only /actuator/health answers, no Server header, the database port is not published. A06 components: FIXED - tomcat-embed-core 11.0.27 is CVE-2026-118028 (9.1, RewriteValve), pinned to 11.0.29 and rebuilt; all 94 runtime jars and npm audit --omit=dev are now clean (osv.dev, 24 December 2026). A07 authentication: covered in Phase 17 - a new session id at sign-in, sign-out closes it at once, a password change ends every session, ten sign-ins per 15 minutes per address and per account, the same answer for an unknown address as for a wrong password, a reset link usable once. A08 integrity: covered - the webhook never trusts its body, it asks the provider with the id; no script from another address (policy plus self-hosted fonts); Flyway checksums; no CDN. A09 logging: FIXED - deleting an account now takes the address out of the audit trail too (AuditService.renameActor; measured: user 12's rows read removed-12@soz.invalid), and the mail text with its one-time link is out of the log (README says to read mail_outbox instead). Covered: sign-in, failed sign-in, sign-out, password change and reset, role change, block, and every admin and finance change are in the trail, with no password or token in it (0 rows match). A10 SSRF: covered - one outbound host in the whole backend (Mollie, base URL from configuration), the renderer fetches only SOZ_API_ORIGIN, and no address from a request is ever fetched. Open with a reason: the database role is the superuser of its own cluster because V1 runs CREATE EXTENSION pg_trgm, which an ordinary owner may not do; the cluster holds nothing but the soz database and its port is not published, and creating the extension at init time to drop the superuser flag cannot be tried here (no Docker) - §17. |
| 20 Data and money | 2026-12-24 | passed with fixes | Data and money, all measured. Migrations: V1 to V5 ran on two empty databases, one without demo data (0 books, 1 bootstrap owner, 12 shipping rates, 6 legal pages) and one with it (8 books, 4 accounts, 4 orders, 9 sales rows), both without a single error in the log. The worked example of §9 is exact on the screen and in the database: 100 copies at 21.80 incl. 9% gives net sales 2000.00 with 180.00 VAT, costs 1200.00, earned 400.00, advance 100.00, owed 300.00 and a result of 400.00 for Soz; the sales row holds quantity 100 and 2180.00/180.00/2000.00. Every royalty model checked on its own book: percentage of sales 10% of 1000.00 = 100.00; a fixed 2.50 per copy on 40 copies = 100.00 with a 150.00 advance giving 0.00 owed; a book with a loss (500.00 net, 900.00 costs) earns 0.00 and shows -400.00; a refund of five copies entered as a correction lowers net sales to 900.00 and the royalty to 90.00; an advance of 500.00 above 20.00 earned leaves 0.00 owed; a payout of 40.00 lowers what is owed to 50.00 and leaves earned at 90.00. Every money column in the database is numeric (the two that are not are the fixed-price flags, which are booleans). The SQL checks all return zero rows: orders without lines, paid orders without a payment, paid orders missing from sales, stock that is not the sum of its movements, items_total or total or VAT that does not match the lines (order VAT is the line VAT plus the VAT inside the shipping charge, at the highest rate in the basket), line totals that are not price times quantity, and gaps in the invoice numbers. Ten orders at once for the last copy: exactly one 200 and nine 409 'Not enough copies', stock 0, one SALE movement, the nine losers still quotes. The same webhook five times: the order stays PAID, the sales row stays one and the stock stays 8. Performance measured with 1000 books, 10000 orders, 10000 lines, 5001 sales rows, 1000 agreements and 1000 costs. Three N+1 problems found and fixed with one snapshot class (RoyaltyWindow) and five bulk queries: the finance overview went from 88000 statements and 7.0 s to about 29 statements and 132 ms, the writers-owed list from 5835 statements and 735 ms to about 34 statements and 116 ms, and the year report from 6.5 s to 150 ms; the numbers are unchanged (the per-book screen still uses the old per-book code and agrees to the cent: 1304.07 both ways). The catalogue list read the whole books table because books_language_idx covers only PUBLISHED while the list asks for PUBLISHED and COMING_SOON; V5__catalogue_index.sql adds the index that matches filter and sort, and the plan is now an index-only scan with no heap fetches (0.833 ms to 0.125 ms). Also fixed: a second payment attempt made a second payment at the provider while the first was still open, so one order could be paid twice; it now returns the open payment's own page (measured: one payment row, the same checkout address). Every list stays under 300 ms at that volume: public books 23 ms, page 20 12 ms, search 18 ms, one book 13 ms, authors 13 ms, sitemap 54 ms, admin books 28 ms, admin orders 37 ms, stock 17 ms, dashboard 44 ms, finance overview 132 ms, sales 34 ms. Low, logged not fixed: the admin order list groups all 10000 orders before it takes 25 rows (13.7 ms today, and it grows with the table); paging the orders first and joining the lines afterwards would fix it when order volume asks for it. |
| 21 Code review | 2026-12-24 | passed with fixes | Code review and clean repo, every check of §21 run against the code and the running application. Backend: no controller holds SQL (0 of 24), no @Autowired anywhere (constructor injection only), separate records per audience already in place, and the application starts, which proves there is no injection cycle. Two classes that did too much were split along one seam: InvoiceService (148 lines) and InvoiceRepository (221) now own invoices and credit invoices, FinanceService went from 553 to 446 lines and FinanceRepository from 684 to 486; the controller and the exports call the new service, and every invoice endpoint was measured again afterwards (list, one invoice, create, send, pay, credit, a second send 409, a second credit 409, the CSV export, and 404 for an unknown id), with the amounts exact: 3 x 20.00 at 9% plus 4.95 at 21% gives 64.95 + 6.44 = 71.39 and the credit note -71.39. Fixed: no Mollie call happens inside a transaction any more. placeFromQuote held the stock rows while it waited for the provider, payAgain did the same, and the webhook asked the provider in the middle of its transaction; the database half now commits first (TransactionTemplate) and the provider is asked outside it, with the answer written in its own transaction. Measured again after the change: quote to order to test payment to PAID, one payment row, one sales row, one stock movement, and a second attempt still returns the same checkout address. Mail stays inside the transaction on purpose: ShopMails only writes a row in mail_outbox, and the SMTP send is the scheduled OutboxSender, so the row and the order commit or fail together. Fixed: the invoice payment form asked for a payment date that was thrown away (paid_at was now()); the date the owner gives is now stored (measured: 2026-12-20 00:00 Amsterdam). Fixed: a credit invoice in draft counted as a negative open amount, so the overview could show less than nothing open (-121.07 in the test); credit notes are left out of what is still to be collected, because the invoice they credit is already closed (167.78 after the fix). Duplication: jscpd went from 42 clones and 1.67% of lines to 38 and 1.53% (java 1.15% to 0.92%, typescript 2.14% to 2.08%); what is left is import blocks and per-table row mappers. Merged: monthsBetween in two services into common/db/Months, the mail outbox column list and row mapper, the author list and count queries into one pair with a published flag, the two date formatters in the frontend (one parse, one set of day parts), and the write-and-refresh block of three admin detail screens into core/write.ts. Removed: five UI components nothing imported, four unused @fontsource dependencies, an unused emptyPage helper, two exports that are only used inside their own file, a dead invoiceStatus query, and eight translation keys named nowhere (all four files now hold 1127 keys and are identical). ESLint did not exist and now does (angular-eslint 22.9, template accessibility rules, no-explicit-any as an error, a lint target in angular.json): 140 files, 0 problems. Frontend house rules measured: 0 occurrences of any, 0 HttpClient in a page component, no subscription left open (core/load.ts unsubscribes through DestroyRef). The three screens whose code changed were used by hand in the browser as the owner: a partial payment of 20.00 on invoice 2026-0006 (paid 20.00, open 51.39, the amount field cleared), order 2026-000064 set to packed with a note, and two notes saved on project 3 (row 12 of project_events). Both builds pass and knip reports nothing but proxy.conf.mjs, which angular.json uses. Low, logged not fixed: templates call small formatting methods (money, moment) instead of computed signals - with zoneless Angular each one runs on change detection; it costs nothing measurable today and changing it would touch about a hundred screens. |
| 22 Layout | | not started | Run 2 |
| 23 User flows | | not started | Run 2 |
| 24 SEO and speed | | not started | Run 2 |
| 25 CI | | not started | Run 2 |
| 26 Deployment | | not started | Run 2 |
| 27 Attack | | not started | Run 2 |
| 28 Final audit | | not started | Run 2 |
| 31 Demo catalogue | 2026-12-25 | made | The 60 demo books of `soz-demo-books/books.json` with their 180 pictures. V6__demo_books.sql gives books a `sku`, `is_demo_data`, `is_new`, the facts a book page shows (publisher, edition, age group, tags, size in mm, weight, shipping text, cover alt text, demo rating) and a `book_images` table for front cover, back cover and mockup; authors get `name_latin`; two genres (filosofie, interviews) join the ten of V2. DemoBookImporter reads the file at startup when `soz.demo-data` is true, keys on `sku`, writes stock only when a book is first added (with an INITIAL movement), copies each picture once into `demo-books/` in the storage folder, and stops with the sku named when a book is unusable. A price is a sale when `compare_at_price_eur` is higher: then it becomes the price and `price_eur` the sale price (12 of 60). The home page's new books now ask for `is_new`; the language filter no longer counts English as 'another language'. The book page shows the three pictures, the facts, the shipping text, what is on the shelf and the demo rating, each book in its own reading direction. Never built, never run, never tested; the import has not been executed. |
| 33 Demo catalogue finished | 2026-12-25 | made | The 60 demo books checked, imported and shown as a bookshop. Import: all sixty are read and checked before the first one is written (sku twice, a missing field, a genre with no shelf, an unknown binding, a picture that is not on the disk), and the message names the book and the field; nothing is saved when one fails. Pictures: the gallery is front cover, the printed book, back cover, each with its own alt text, and beside every picture a 400 px and an 800 px version is written with ImageIO (V7__book_image_sizes.sql holds `small_file_id` and `medium_file_id`); nothing is ever enlarged. API: binding and price filters on the catalogue, `sku` on a book, `mockupUrl` and `isNew` on a book in a list (one extra query for a whole list, no N+1), `/public/books/{slug}/related` with more by the writer and books on the same shelf in the same language, a `sale` row on the home answer, and the home rows dealt out language by language so one language never fills a row. Screens: a cover is contained in a 2:3 frame on warm paper with a soft shadow and is never cut; a card carries the language, at most one badge (sold out, else the discount, else new) and fades to the printed book under a real mouse in 300 ms; the books page filters on binding and price and keeps both in the address; the book page gallery has arrows, a full-screen view, the arrow keys and a swipe, and two rows beneath it; the home window shows three books as printed objects and a shelf per language. 15 English keys added, one dead key removed. Never built, never run, never tested; the import has not been executed. |
| 34 Admin dashboard | 2026-12-25 | made | The first admin screen rebuilt as a board of blocks, in the shape of the reference picture. Backend: `/admin/dashboard` now also answers the shop pipeline (orders per status), orders per day over a fortnight counted on the Amsterdam calendar day with the quiet days filled in by `generate_series`, the five best-selling titles of the last ninety days in copies, the size of the house (titles published, authors, projects) and the five reviews still waiting; all of it summed in SQL, no new table and no migration (`orders_status_idx` and `order_items_book_idx` already carry the queries). Not one amount of money is in that answer: what the house earns, costs and owes stays behind the OWNER-only `/owner/finance/overview`, which the screen asks for only when an owner is reading, so staff never receive it. `AdminContentRepository.reviews` took a limit instead of a fixed 200. Frontend: one frame for the whole admin (cloth top band, grouped column, hamburger under a laptop), the dashboard as twelve-column cards with its own loading, empty and error state per block, `soz-donut-chart` added and `soz-bar-chart` taught counts, a unit and a screen-reader table, and `orderStatusTone` moved beside the status label so the shop and the admin cannot disagree. Image blocks that do not fit a publisher were replaced: sales by channel became orders by status, customer overview became the house and its projects per phase, store performance became costs, royalties, result, open invoices and what is owed to writers. The picture's period dropdown is on the owner's sales block (this month or this year so far, through the `/owner/finance/overview` the screen already uses); `thisMonth()` joined `thisYear()` in the finance period helper. A block on a board keeps still under the pointer and only its shadow deepens: `.card-still`, written once in styles.css beside the rest of the hover language, because a board of nine cards lifting at once is noise. Both order queries are bounded on the stored moment as well as on the Dutch day, a day wide on either side, so `orders_status_idx` carries them instead of the whole table being read. A title or a reader's name in another language carries `dir="auto"`. 25 English keys added; the other three languages are Mohammad's. The board is one request, so it has one loading and one error state with an empty state per block; the owner's two money blocks load on their own and can fail without touching the rest. Never built, never run, never tested. |
| 35 Local database | 2026-12-25 | made | The dev server could reach no API and the API could reach no database: nothing was listening on 8081 and PostgreSQL was not on this machine at all (no `psql`, no `pg_ctl`, no package, no Docker), while `.env` asks for `127.0.0.1:55432`. `scripts/localdb.sh` now runs a PostgreSQL 16.16 of its own: the Ubuntu packages are unpacked under `.localdb/root` with `dpkg -x` (no root, two commands, written in the script's own comment), the cluster lives in `.localdb/data`, it listens on 127.0.0.1 at the port read out of `SOZ_DB_URL`, and the first start makes the `soz` user and the `soz` database from `.env` without ever printing the password. Trust over the local socket for `psql`, scram-sha-256 over TCP, which is what the API uses; the role is superuser for the same reason §17 already names, `CREATE EXTENSION pg_trgm` in V1. `.localdb/` is in `.gitignore`, so no binary, no cluster and no log is ever committed. Measured: the cluster is up and the API's own credentials connect over TCP to the `soz` database. The API itself was not started and Flyway has not run; that is Mohammad's step. Development only - production keeps the PostgreSQL of `docker-compose.yml`. |
| 37 Bootstrap | 2026-12-26 | made | The frontend moved from Tailwind 4 to Bootstrap 5.3 and Tailwind was removed from the project (packages, PostCSS setup and styles.css). Bootstrap is built from source in `src/styles.scss`, and only the parts the site uses (reboot, type, images, containers, grid, forms, buttons, card, badge, helpers, utilities), so the stylesheet stays small; no Bootstrap JavaScript is loaded - every menu, drawer, tab and dialog is still Angular's own. One place holds the house: `styles/_bootstrap-config.scss` carries the Soz spacing scale (quarters of a rem, so `mt-8` is 2rem and `p-4` is 1rem - not Bootstrap's own ladder), the breakpoints the design was drawn on (640/768/1024/1280), the palette as theme colours (`bg-cloth`, `text-gold`, `border-line`), the fonts, the 2px corner and the shape of every control; `styles/_bridge.scss` binds Bootstrap's custom properties to the tokens, so the cloth still changes with the language while the page runs. Right to left needs no second stylesheet: `styles/_bootstrap-utilities.scss` turns every utility that points to a side into a logical property (`ms-`, `pe-`, `text-start`, `border-start`, `rounded-start`, `start-`/`end-`, `float-start`), and adds the ladders the design asks for (opacities, type sizes, fixed widths and heights, min-height, max-width, aspect ratio). Every template was rewritten class by class: `d-flex`, `align-items-center`, `fs-sm`, `fw-medium`, `visually-hidden`, `min-h-44`, `mw-prose`; a field is a `form-control` or a `form-select`, a label a `form-label`, a framed sheet a Bootstrap `card`, and `.field`, `.label` and `.card-framed` are gone. What Bootstrap has no class for is a small shared style in `styles/_utilities.scss` (clamped lines, the named grids, hover helpers, the display face) or `_components.scss` (the Soz pieces: shell, chip, pill, stat, rail, drawer, table, the file button, the count on the basket). `styles/_reset.scss` puts back the flat page Tailwind's preflight used to give: no bullets, no list indent, no browser chrome on a button, no stray margins. Checked by compiling the stylesheet with sass and by matching every class used in a template against the classes the build produces; the app itself was never built, never started and never tested, and no page was looked at in a browser. |

## 17. Needs Mohammad or the client

🔴 blocks the launch.

### To decide (the application already works with the default)

- Is English the fourth language? (D-01) — built as English.
- Kurmanji left-to-right, or right-to-left in Arabic script? (D-02) — built left-to-right; one line in `frontend/src/app/core/i18n/languages.ts` changes it.
- Is graphite right for English? (D-03) — built as graphite `#2B2724`.
- May writers see their percentage in the portal? (D-07) — built without percentages.
- Should the book page show how many copies are on the shelf? — built showing it, because the demo catalogue asks for it; one line in `PublicBookDto.Detail` takes it out again.
- Shipping costs per country, free shipping from which amount, delivery time — placeholder rates in `V2__reference_data.sql`, all marked [TO CONFIRM].

### To supply

- 🔴 Legal name, address, KVK number, VAT number, IBAN
- 🔴 Real books: texts, covers, ISBN, prices, stock, preview PDFs
- 🔴 The 60 demo books (`SOZ-DEMO-001` to `SOZ-DEMO-060`) and their 180 pictures are invented and must be switched off or replaced before go-live; their ISBNs may never reach a shop. README says how to remove only those books.
- 🔴 Final legal texts, checked by someone qualified. Six draft pages are now on the site in four languages
  (terms, privacy statement, cookies, returns and shipping, payment and delivery, company details). Every one
  starts with the word "concept" and carries the concept mark until the owner turns it off in the admin.
  Inside those texts, every fact nobody has confirmed is written as [TO CONFIRM]: street and postcode, KVK,
  VAT number, IBAN and account name, the return address, the court district, the name of the hosting company,
  the name of the mail provider, the carrier, the shipping rates per zone and the amount for free shipping.
- 🔴 Kurdish and Arabic interface texts proofread by native speakers (D-13)
- Contents and prices of the all-in publishing packages — three packages (Basis, Compleet, Vertaling) are
  described on the publish page with their contents only; every one says "price on request", so no invented
  amount stands on the site.
- The story behind the name Soz, in the client's own words — the About page now carries a draft story in four
  languages (`about.story`), written from the brief alone: no founding year, no team, no numbers. It is text to
  replace, not to correct.
- Opening photo, author photos, logo as a vector file (the logo is redrawn as SVG from the JPEG in the brief)
- Current agreements, costs and sales per book, to start the finance module

### To arrange, in the client's name

- 🔴 Mollie account with iDEAL, Wero, card and PayPal switched on
- 🔴 EU server, and access to the DNS of sozpublishing.nl
- 🔴 SMTP details of the existing mailbox or a sending service
- 🔴 VAT treatment of sales abroad (EU one-stop shop) and of royalties, checked with the bookkeeper.
  The shop now charges VAT on shipping at the highest rate of the books in the order (9% for printed
  books), which follows the Dutch main-rule for carriage. One line in `QuoteCalculator` changes it.
- Registration of fixed prices for Dutch books at devasteboekenprijs.nl
- Google Analytics property, if wanted
- Production values for every name in .env.example

### Tests still missing (added in Run 2)

- Claude writes no test code in Run 1. There is no automated test of any kind: no unit test, no integration test, no end-to-end test. Everything is checked by hand in Run 2.

### Added during the run

- Invoice numbers are taken with `MAX(sequence) + 1` inside the transaction that saves the invoice, which is
  gapless per year as §9.8 asks. Two people saving at the very same moment get a conflict on the unique index
  and the second one has to save again. Serialising the number (an advisory lock or a per-year counter row) is
  a Run 2 decision.
- The finance overview works a royalty out per book and per month, which is one query per book per month. That
  is fine for a list of a few dozen books and should be looked at again before the catalogue grows.
- `/sitemap.xml` and `/robots.txt` come from the API, because the list of books and pages is in the
  database. The Caddyfile of Phase 15 must send those two addresses to the API and everything else to the
  SSR server, or a search engine gets the Angular page instead of the sitemap.
- The share image (`frontend/public/og-nl.png` and one per language) is drawn from the wordmark in a system
  serif, because the house fonts are only installed when the frontend is built. Replace the four files, or
  the script that made them, once the logo is available as a vector file.
- Three retention periods have no job yet and are done by hand for now: contact messages (two years),
  sent mail in the outbox (ninety days) and the audit log (two years). They are named in
  `docs/data-inventory.md` and are a Run 2 job.
- The privacy statement promises that web server logs with an IP address are kept thirty days. That is a
  setting of the hosting and of Docker, not of this application; `docs/deploy.md` (Phase 15) must hold it.
- The nightly clean-up never removes an address that ends in `@demo.sozpublishing.nl`, so a local database
  keeps its demo orders and manuscripts (guardrail 7). A real address that happens to end that way would be
  skipped too; that is accepted, because the domain is not a real one.
- Decide with the bookkeeper whether a royalty invoice is a self-billed invoice from Soz to the writer or a
  purchase invoice from the writer. The screen can make both; only the wording differs.
- A campaign is sent by putting one mail per reader in the outbox inside one transaction. For a few thousand
  readers that is fine; above that the send should be split into batches (a Run 2 decision).
- Seventeen demo books carry a `publication_date` in the future (up to 2027-01-30) and are still imported as
  `PUBLISHED` and in stock, because the demo data says `In stock`. Decide whether a book whose date has not
  come yet should be `COMING_SOON` instead; the catalogue already shows that state everywhere.
- Four fields of `books.json` are not stored, because the catalogue already holds what they say: `category`
  (the same word as the language), `currency` (always EUR, and the shop is in euros), `language_local_name`
  and the demo `id` (the `sku` is the key). Say so if any of them should be kept.
- The demo `rating` and `reviews_count` are shown only while no reader has written about the book. They are
  demo figures on the book itself; no review and no reader was invented for them.
- The SMTP user and password of info@sozpublishing.nl are needed before mail can really go out. Names only:
  `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `SPRING_MAIL_USERNAME`, `SPRING_MAIL_PASSWORD`. Until they are set,
  `soz.mail.enabled=false` keeps every mail in the outbox table and in the log (§3.5).
- The Google Analytics measurement id (`SOZ_ANALYTICS_GA_ID`) is empty by default, so nothing is loaded at all.
  With an id, the script is still only asked for after the visitor says yes (D-16).
- Consent is stored as a version name, not as the sentence itself: `newsletter-consent-2026-12` in
  `NewsletterService`, `mail-consent-2026-12` in `AccountController`, and `v1` in the browser's
  `ConsentService` for the cookie question. Raise the matching version whenever the wording of that text
  changes, so old consent is never presented as consent to new words.

#### Phase 15: what the build showed and what is still untried

- 🔴 **The application has never been started against a database.** This laptop has no PostgreSQL and
  no Docker, and installing either needs `sudo`, which §3 forbids. Both builds pass and the renderer
  was started on its own, where every page answered: `/nl`, `/ku`, `/ar` (right-to-left), `/en`,
  `/nl/books`, `/nl/publish`, `/nl/admin`, and an unknown address gave a real 404. The first start
  with a database is the first thing to do on Mohammad's machine (`docs/deploy.md`).
- Spring Boot 4.2 carries Jackson 3 (`tools.jackson`) and no Jackson 2 at all, so four files moved
  across, `JsonMapperBuilderCustomizer` took the place of `Jackson2ObjectMapperBuilderCustomizer`,
  and `WRITE_BIGDECIMAL_AS_PLAIN` is gone because Jackson 3 always writes a BigDecimal in full.
  Look at one price in a real answer once the API runs, to see that money is still `19.95`.
- Spring Security 7 has no `AntPathRequestMatcher`; the webhook exception now uses
  `PathPatternRequestMatcher.pathPattern("/api/v1/webhooks/**")`. The webhook itself is
  `POST /api/v1/webhooks/payments`, which is what `SOZ_PAYMENTS_WEBHOOK_URL` must point at.
- The content security policy is written by the renderer, not by Caddy, because only the renderer
  knows the one-time number it stamps on Angular's own inline script and styles
  (`frontend/src/server.ts`). Anything added later that loads from another address - a map, a video,
  another analytics tool - has to be named there or the browser will refuse it. Critical-CSS
  inlining is switched off in the production build for the same reason: it writes an inline handler.
- The renderer answers only for the names in `allowedHosts` (localhost and `SOZ_SITE_BASE_URL`) and
  trusts exactly two forwarded headers, both of which Caddy overwrites itself.
- Rendering on the server reaches the API at `SOZ_API_ORIGIN` (`http://api:8080` in compose,
  `http://localhost:8080` on a laptop). A path on its own has no host on the server, and an address
  pointing back at the renderer would make it answer itself.
- Never run, because there is no Docker here: `docker compose build`, `docker compose up`, both
  Dockerfiles, the Caddyfile and `scripts/backup.sh`. Run `caddy validate --config Caddyfile` and one
  backup-and-restore round on a test machine before the real deployment.
- New names in `.env.example`, values never in the repository: `SOZ_DOMAIN`, `SOZ_ACME_EMAIL`,
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, `SOZ_API_ORIGIN`.
- After a failed payment the order is cancelled and the copies go back, exactly as the state diagram
  in §10 says, so "try again" means a new quote and a new order. A visitor who simply closes the
  payment page keeps the order: a second attempt sends them back to the same payment. If the client
  would rather keep a failed order open for an hour so the customer can pay again without
  rebuilding the basket, that is a change to §10 and to the order states.
- The database role the API uses is the superuser of its own cluster, because `V1__schema.sql`
  runs `CREATE EXTENSION IF NOT EXISTS pg_trgm` and an ordinary owner may not create that
  extension. The cluster holds nothing but the `soz` database and its port is not published, so
  nothing outside the compose network can reach it. To drop the flag as well, create the extension
  once in an init script and then `ALTER ROLE soz NOSUPERUSER`; that cannot be tried here, because
  there is no Docker on this machine.
- 🔴 A refund in the admin books the ledger, restores the stock and mails the customer, but it does not
  ask the payment provider for the money: the `PaymentGateway` interface has only `create` and `status`.
  The money itself is still sent back by hand in the Mollie dashboard, and the admin text now says so in
  four languages. Either Mohammad refunds by hand after every refund in the admin, or a `refund` method
  is added to the gateway before a real payment is ever taken.
- Registration is refused after five attempts per hour from one address (`RateLimits.FORM_LIMIT`), and
  refused attempts count too. Behind one shared address - a library, a school, an office - the sixth
  visitor of the hour cannot register. Raise it, or key the limit on the address and the mailbox
  together, if that ever happens.
- The fonts are served from `frontend/public/fonts` with hand-written `@font-face` blocks, so Latin,
  Latin Extended and Arabic are separate files and a Dutch page never carries Arabic. The two faces
  of the first screen are preloaded.
- The local `soz` database now also holds what the Run 2 checks made: orders, sales rows, stock
  movements, invoices `2026-0005` to `2026-0012`, notes on project 3 and two deleted throwaway
  accounts. Nothing of the demo data was removed. A clean database at any moment: drop nothing, make
  a second one and start the API with `SOZ_DEMO_DATA=true` against it (see `docs/deploy.md`).
- Money leaves the API as a JSON number, not a string (`"total": 71.39`). The browser reads it with
  the precision of a double, which is exact for every amount this shop can reach; if invoices ever
  run into millions, or another system reads the API, say so and the amounts become strings.


## 
## 18. Readiness checklist and percentage


Tick only what was proven in Run 2.      👤 = only a human can do it. 🔴 = launch blocker.
area score = ticked ÷ total and readiness = Σ (area score × weight) . An open 🔴 caps the result at 79%
and means NO-GO. ≥ 90% is GO. 80–89% is GO only with a written list of accepted risks. Below 80%
is NO-GO.

Area                                         Weight         Ticked / total     Points

A Requirements of the brief                  15

B Security                                   20
Area                                        Weight       Ticked / total        Points

C Attack test                               10

D Shop and money                            15

E Data                                      8

F Languages and design                      10

G Legal and privacy                         8

H SEO and speed                             5

I Code and CI                               4

J Deployment and backup                     5

Total                                       100                                = readiness %


A. Requirements (15)

        🔴 Every R-number in §4 is met, or accepted by the client in writing
        👤 Mohammad tested the application himself
        All eight user flows of Phase 23 work


B. Security (20)

        🔴 No secret in code, history, bundle or logs
        🔴 The access table in §11 is confirmed for every role
        🔴 No user reaches another user's data by changing an id
        🔴 Finance and percentages are refused to staff, writers and readers
        🔴 Passwords hashed with bcrypt, never returned
        Sessions end at sign-out, password change and blocking
        CSRF, cookie flags and CORS right
        Rate limits on sign-in and every public form

        🔴
        Every request validated, no extra field accepted
           Debug off: no stack traces, source maps or SQL log
        Security headers on every response
        No high or critical dependency issue

C. Attack test (10)

        🔴 Addresses, methods and roles
        🔴 SQL injection and scripts
        🔴 Shop and payment attacks
        Sessions, reset and secret links

        File uploads and private files
        Report complete, every fix tried again

D. Shop and money (15)

        🔴 The server sets every price, and quote, order, payment and invoice agree
        🔴 Payment status comes only from Mollie. A repeated webhook changes nothing
        🔴 The last copy can be sold only once
        🔴 The worked example in §9 gives exactly these amounts
        Refunds correct stock, sales and royalties
        Withdrawal button works and confirms by mail
        Discounts skip fixed-price books
        Exports open correctly in Dutch Excel, with Arabic and Kurdish names
E. Data (8)

     🔴 Migrations run on an empty database
     All SQL checks of Phase 20 return zero rows
     Money is numeric, constraints are in the database

     🔴
     Main lists use an index, no N+1
       Demo data and demo sign-ins are absent in production, and kept in the repo

F. Languages and design (10)

     🔴 All four languages complete, with equal keys
     👤 🔴 Kurdish and Arabic proofread
     Right-to-left correct on every route
     Every route clean at 1440, 768 and 390 px
     Colour rules R2.2 and R2.3 kept
     No serious accessibility issue

G. Legal and privacy (8)

     🔴 All legal pages linked on every page
     👤 🔴 Texts final, no              left
     🔴 No request to Google before consent
                          [TO CONFIRM]


     Export and deletion of an account work
     Marketing only to people who agreed, unsubscribe in every mail
     docs/data-inventory.md complete

H. SEO and speed (5)

     Titles, descriptions, canonical, hreflang, sitemap and JSON-LD right
     Unknown addresses return 404
     Lighthouse targets of Phase 24 met

I. Code and CI (4)

     ESLint clean, no duplicates, no unused code
     CI builds, lints and scans for secrets
     Missing tests listed in §17

J. Deployment and backup (5)


     🔴
     Starts from a fresh clone with docs/deploy.md only

     🔴
        A backup was restored
        Rollback was practised
     👤 Hosting, domain, mail and Mollie live. Existing mailbox still works

## 19. Prompts to paste


Run 1: make it

 Read SOZ-INSTRUCTIONS.md and do Run 1: Phases 0 to 15, in order, without asking me anything.
 Don't test, build or start anything before Phase 15. Save tokens: write each file once and don't
 print long output. Obey §3, log in §16 and §17, then stop and report as Phase 15 describes.


Run 2: test it
 Read SOZ-INSTRUCTIONS.md and do Run 2: Phases 16 to 28, in order, without asking me anything.
 Keep all demo data and write no test code. Obey §3, log in §14 to §18, and finish with the
 Phase 28 report and the readiness percentage.


If a session ends early

 Read SOZ-INSTRUCTIONS.md and continue with the first phase in §16 that isn't "made", "passed" or
 "passed with open items". Stay in the same run. Don't redo finished phases.
