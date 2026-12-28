# Data inventory

Every column in the Soz Publishing database that holds personal data, what it is for, on which
legal basis it is kept and how long it stays. Keep this file and the privacy statement
(`pages.slug = 'privacyverklaring'`) in step: the periods below are the periods that page promises.

Retention is set in `soz.retention` (`SozProperties.Retention`) and carried out by
`common/privacy/RetentionJob`, which runs every night at 03:15 Amsterdam time. Every period below
is carried out by that job; none is left to a human.

Legal bases: **contract** = performance of the contract, **law** = a legal duty,
**consent** = the person said yes, **interest** = a legitimate interest, weighed and written down.

## users

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `email` | sign-in name and where mail goes | account, orders, mail | contract | while the account exists |
| `password_hash` | bcrypt hash, never the password | signing in | contract | while the account exists |
| `first_name`, `last_name` | name on the order and in letters | orders, mail | contract | while the account exists |
| `phone` | for a question about a delivery | delivery | contract | while the account exists |
| `address_line1`, `address_line2`, `postal_code`, `city`, `country` | delivery address | delivery | contract | while the account exists |
| `locale` | the language to write in | mail and pages in one language | contract | while the account exists |
| `marketing_consent_at`, `marketing_consent_text` | date and text version of the marketing yes | proof of consent (R9.2) | consent | until consent is withdrawn, then the withdrawal itself |
| `last_sign_in_at` | last sign-in | seeing a strange sign-in | interest | while the account exists |
| `anonymised_at` | when the account was emptied on request | right to erasure | law | kept, so the erasure can be shown |

Deleting an account empties the name, address and phone and writes `anonymised_at`; the order rows
stay, because the tax law asks for them.

## user_tokens

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `token_hash` | SHA-256 of the link value, never the value | one-use links | contract / consent | `soz.retention.token-days`, default 7 days after expiry, by `RetentionJob` |
| `email` | who the link was for | confirming an address or a newsletter | contract / consent | the same |

## SPRING_SESSION, SPRING_SESSION_ATTRIBUTES

The signed-in session. Holds the user id, not a name. Spring Session removes a session when it
expires, at the latest thirty days after the last request.

## stored_files

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `original_name` | the file name the sender chose | recognising a manuscript or an invoice | contract / interest | with the record it belongs to |
| `uploaded_by` | which account sent it | knowing where a file came from | interest | the same |

A manuscript file is removed with its manuscript by `RetentionJob`.

## authors

Public data a writer agreed to publish: `name`, `sort_name`, `bio`, `country`, `website`,
`user_id`. Basis: contract. Kept while the author is in the catalogue; taking an author offline is
a setting (`published`), not a delete.

## reviews

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `user_id` | which account wrote it; the name shown comes from that account | showing the review | consent | until the writer asks for it to go |
| `title`, `body`, `rating` | the review itself | showing the review | consent | the same |
| `approved_by` | which member of staff let it through | being able to show who decided | interest | the same |

## favourites

`user_id` with a book. Basis: contract. Kept while the account exists.

## contact_messages

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `name`, `email`, `phone` | who wrote and how to answer | answering the message | interest | `soz.retention.handled-message-days`, default 730 days after it was handled, by `RetentionJob` |
| `subject`, `message` | the question itself | answering the message | interest | the same |
| `locale` | the language to answer in | answering in one language | interest | the same |

## newsletter_subscribers

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `email`, `name` | where the newsletter goes | the newsletter | consent | until the reader leaves |
| `wants_books`, `wants_events`, `wants_offers` | the three interests | sending only what was asked for | consent | the same |
| `confirmed_at` | when the address was confirmed | proof that the reader asked | consent | the same |
| `consent_at`, `consent_text` | date and text version of the yes | proof of consent (R9.2) | consent | the same |
| `unsubscribed_at` | when the reader left | never mailing them again | interest | kept on purpose; the row is never deleted |
| `locale` | the language to write in | the newsletter in one language | consent | until the reader leaves |

## orders, order_items, payments, withdrawals

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `orders.email`, `first_name`, `last_name`, `phone` | who ordered | delivery, invoice, questions | contract, then law | paid: seven years (tax law). Never paid: `soz.retention.unpaid-order-days`, default 180 days, by `RetentionJob` |
| `orders.address_line1`, `address_line2`, `postal_code`, `city`, `country` | where it goes | delivery | contract, then law | the same |
| `orders.note` | what the customer wrote | the delivery | contract | the same |
| `orders.token` | the secret link to the order | a guest following their order (D-11) | contract | the same |
| `orders.user_id` | the account, when there was one | account history | contract | the same |
| `order_items` | what was bought | invoice, returns, guarantee | contract, then law | the same |
| `payments.provider_payment_id`, `method`, `amount` | what Mollie said | checking the payment | contract, then law | the same |
| `withdrawals.reason` | what the customer wrote | handling the withdrawal | contract, then law | the same |

Card and account numbers never reach this database; Mollie keeps those.

## manuscripts

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `name`, `email`, `phone` | who sent it in | answering, and a contract if it is accepted | interest / contract | accepted: with the project. Declined: `soz.retention.declined-manuscript-days`, default 365 days, by `RetentionJob` |
| `title`, `genre`, `summary`, `file_id` | the work itself | reading and judging it | interest / contract | the same |
| `consent_at` | when the sender agreed to the terms | proof of consent | consent | the same |
| `handled_by`, `note` | who decided and why | being able to explain a decision | interest | the same |

## projects, project_events, documents, notifications

`author_id`, `created_by`, notes and documents about the work of publishing a book. Basis:
contract. Kept while the project exists and seven years afterwards, because invoices and
agreements hang from it.

## agreements, royalty_payouts, invoices, invoice_lines, sales, costs

Money about a named writer: share, advance, amounts paid, invoice address. Basis: contract and
law. Kept seven years after the year they belong to, as the tax law asks.

## mail_outbox

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `to_address`, `subject` | who was written to, and about what | proof that it was sent, and a retry when it failed | contract / interest | `soz.retention.sent-mail-days`, default 90 days after sending, by `RetentionJob` |
| `body_text` | the mail as it was written | sending it, and a retry when it failed | contract / interest | blanked as soon as the mail really went out, because it can hold a one-time link; a mail that never went out keeps it until it does |

## audit_log

| Column | What it is | Why | Basis | How long |
| --- | --- | --- | --- | --- |
| `actor_user_id`, `actor_email` | which member of staff did it | being able to show who changed what | interest / law | `soz.retention.audit-days`, default 730 days, by `RetentionJob` |
| `detail` | what changed, never a password or a token | the same | interest | the same |

## Not in the database

Web server logs with an IP address live in the container log, not in a table. The privacy statement
names thirty days for them; the hosting setup in `docs/deploy.md` must hold that (§17).
Google Analytics data lives at Google and only when the visitor said yes; nothing about analytics
is stored in this database.
