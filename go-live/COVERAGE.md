# Soz go-live coverage

One row per endpoint and per route. Every phase fills in `Tested`, `Phase` and
`Result`. At the end of the run no row may be empty. Rebuild the rows with
`python3 -I go-live/coverage-gen.py`; it keeps the three filled-in columns.

Endpoints: 179. Routes: 76.

## API endpoints

| What | Where | Tested | Phase | Result |
| --- | --- | --- | --- | --- |
| `POST /api/v1/account/delete` | AccountController | yes | 5 | ok |
| `GET /api/v1/account/export` | AccountController | yes | 2 | ok |
| `GET /api/v1/account/favourites` | AccountController | yes | 2 | ok |
| `DELETE /api/v1/account/favourites/{bookId}` | AccountController | yes | 2 | ok |
| `POST /api/v1/account/favourites/{bookId}` | AccountController | yes | 2 | ok |
| `GET /api/v1/account/invitations` | AccountController | yes | 2 | ok |
| `PUT /api/v1/account/mail-choices` | AccountController | yes | 5, 7 | ok |
| `GET /api/v1/account/offers` | AccountController | yes | 2 | ok |
| `GET /api/v1/account/orders` | AccountController | yes | 2 | ok |
| `GET /api/v1/account/orders/{number}` | AccountController | yes | 2 | ok |
| `GET /api/v1/account/overview` | AccountController | yes | 2, 3 | ok |
| `POST /api/v1/account/password` | AccountController | yes | 3 | ok |
| `GET /api/v1/account/profile` | AccountController | yes | 2 | ok |
| `PUT /api/v1/account/profile` | AccountController | yes | 3 | ok |
| `GET /api/v1/account/reviews` | AccountController | yes | 2 | ok |
| `POST /api/v1/account/reviews` | AccountController | yes | 5, 7 | ok |
| `DELETE /api/v1/account/reviews/{id}` | AccountController | yes | 2 | ok |
| `GET /api/v1/admin/authors` | AdminCatalogueController | yes | 2 | ok |
| `POST /api/v1/admin/authors` | AdminCatalogueController | yes | 5, 7 | ok |
| `DELETE /api/v1/admin/authors/{id}` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/authors/{id}` | AdminCatalogueController | yes | 2 | ok |
| `PUT /api/v1/admin/authors/{id}` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/books` | AdminCatalogueController | yes | 2, 11 | ok |
| `POST /api/v1/admin/books` | AdminCatalogueController | yes | 5, 7 | ok |
| `GET /api/v1/admin/books/counts` | AdminCatalogueController | yes | 2 | ok |
| `DELETE /api/v1/admin/books/{id}` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/books/{id}` | AdminCatalogueController | yes | 2 | ok |
| `PUT /api/v1/admin/books/{id}` | AdminCatalogueController | yes | 2 | ok |
| `POST /api/v1/admin/books/{id}/preview` | AdminCatalogueController | yes | 2 | ok |
| `POST /api/v1/admin/books/{id}/status` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/campaigns` | AdminMarketingController | yes | 2 | ok |
| `POST /api/v1/admin/campaigns` | AdminMarketingController | yes | 4 | ok |
| `DELETE /api/v1/admin/campaigns/{id}` | AdminMarketingController | yes | 2 | ok |
| `GET /api/v1/admin/campaigns/{id}` | AdminMarketingController | yes | 2 | ok |
| `PUT /api/v1/admin/campaigns/{id}` | AdminMarketingController | yes | 2 | ok |
| `POST /api/v1/admin/campaigns/{id}/send` | AdminMarketingController | yes | 2 | ok |
| `GET /api/v1/admin/dashboard` | AdminDashboardController | yes | 2 | ok |
| `GET /api/v1/admin/discounts` | AdminShopController | yes | 2 | ok |
| `POST /api/v1/admin/discounts` | AdminShopController | yes | 5, 7 | ok |
| `DELETE /api/v1/admin/discounts/{id}` | AdminShopController | yes | 2 | ok |
| `PUT /api/v1/admin/discounts/{id}` | AdminShopController | yes | 2 | ok |
| `GET /api/v1/admin/documents` | AdminPublishingController | yes | 2 | ok |
| `POST /api/v1/admin/documents` | AdminPublishingController | yes | 5, 7 | ok |
| `DELETE /api/v1/admin/documents/{id}` | AdminPublishingController | yes | 2 | ok |
| `POST /api/v1/admin/documents/{id}/visibility` | AdminPublishingController | yes | 2 | ok |
| `GET /api/v1/admin/files` | AdminCatalogueController | yes | 2 | ok |
| `POST /api/v1/admin/files/documents` | AdminCatalogueController | yes | 5, 7 | ok |
| `POST /api/v1/admin/files/images` | AdminCatalogueController | yes | 5, 7 | ok |
| `POST /api/v1/admin/files/pdf` | AdminCatalogueController | yes | 5, 7 | ok |
| `GET /api/v1/admin/files/{id}/content` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/genres` | AdminCatalogueController | yes | 2 | ok |
| `POST /api/v1/admin/genres` | AdminCatalogueController | yes | 5, 7 | ok |
| `DELETE /api/v1/admin/genres/{id}` | AdminCatalogueController | yes | 2 | ok |
| `PUT /api/v1/admin/genres/{id}` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/mail` | AdminMarketingController | yes | 2 | ok |
| `POST /api/v1/admin/mail/{id}/retry` | AdminMarketingController | yes | 2 | ok |
| `GET /api/v1/admin/manuscripts` | AdminPublishingController | yes | 2 | ok |
| `DELETE /api/v1/admin/manuscripts/{id}` | AdminPublishingController | yes | 2 | ok |
| `POST /api/v1/admin/manuscripts/{id}/decision` | AdminPublishingController | yes | 2 | ok |
| `GET /api/v1/admin/messages` | AdminContentController | yes | 2 | ok |
| `DELETE /api/v1/admin/messages/{id}` | AdminContentController | yes | 2 | ok |
| `POST /api/v1/admin/messages/{id}/handled` | AdminContentController | yes | 2 | ok |
| `GET /api/v1/admin/newsletter` | AdminContentController | yes | 2 | ok |
| `POST /api/v1/admin/newsletter/{id}/unsubscribe` | AdminContentController | yes | 2 | ok |
| `GET /api/v1/admin/orders` | AdminShopController | yes | 2, 11 | ok |
| `GET /api/v1/admin/orders/carriers` | AdminShopController | yes | 2 | ok |
| `GET /api/v1/admin/orders/counts` | AdminShopController | yes | 2 | ok |
| `DELETE /api/v1/admin/orders/{id}` | AdminShopController | yes | 2 | ok |
| `GET /api/v1/admin/orders/{id}` | AdminShopController | yes | 2, 12 | ok |
| `POST /api/v1/admin/orders/{id}/refund` | AdminShopController | yes | 2 | ok |
| `POST /api/v1/admin/orders/{id}/status` | AdminShopController | yes | 2 | ok |
| `POST /api/v1/admin/orders/{id}/tracking` | AdminShopController | yes | 2 | ok |
| `GET /api/v1/admin/pages` | AdminContentController | yes | 2 | ok |
| `POST /api/v1/admin/pages` | AdminContentController | yes | 5, 7 | ok |
| `GET /api/v1/admin/pages/{id}` | AdminContentController | yes | 2 | ok |
| `PUT /api/v1/admin/pages/{id}` | AdminContentController | yes | 2 | ok |
| `GET /api/v1/admin/posts` | AdminContentController | yes | 2 | ok |
| `POST /api/v1/admin/posts` | AdminContentController | yes | 5, 7 | ok |
| `DELETE /api/v1/admin/posts/{id}` | AdminContentController | yes | 2 | ok |
| `GET /api/v1/admin/posts/{id}` | AdminContentController | yes | 2 | ok |
| `PUT /api/v1/admin/posts/{id}` | AdminContentController | yes | 2 | ok |
| `GET /api/v1/admin/projects` | AdminPublishingController | yes | 2 | ok |
| `POST /api/v1/admin/projects` | AdminPublishingController | yes | 5, 7 | ok |
| `DELETE /api/v1/admin/projects/{id}` | AdminPublishingController | yes | 2 | ok |
| `GET /api/v1/admin/projects/{id}` | AdminPublishingController | yes | 2 | ok |
| `PUT /api/v1/admin/projects/{id}` | AdminPublishingController | yes | 2 | ok |
| `POST /api/v1/admin/projects/{id}/notes` | AdminPublishingController | yes | 2 | ok |
| `POST /api/v1/admin/projects/{id}/phase` | AdminPublishingController | yes | 2 | ok |
| `GET /api/v1/admin/reviews` | AdminContentController | yes | 2 | ok |
| `DELETE /api/v1/admin/reviews/{id}` | AdminContentController | yes | 2 | ok |
| `POST /api/v1/admin/reviews/{id}/decision` | AdminContentController | yes | 2 | ok |
| `GET /api/v1/admin/shipping` | AdminShopController | yes | 2 | ok |
| `POST /api/v1/admin/shipping` | AdminShopController | yes | 5, 7 | ok |
| `PUT /api/v1/admin/shipping/{id}` | AdminShopController | yes | 2 | ok |
| `GET /api/v1/admin/stock` | AdminCatalogueController | yes | 2 | ok |
| `GET /api/v1/admin/stock/movements` | AdminCatalogueController | yes | 2 | ok |
| `POST /api/v1/admin/stock/movements` | AdminCatalogueController | yes | 5, 7 | ok |
| `GET /api/v1/admin/withdrawals` | AdminShopController | yes | 2 | ok |
| `POST /api/v1/admin/withdrawals/{id}/handled` | AdminShopController | yes | 2 | ok |
| `POST /api/v1/auth/forgot` | AuthController | yes | 2, 3 | ok |
| `POST /api/v1/auth/login` | AuthController | yes | prepare, 3 | ok |
| `POST /api/v1/auth/logout` | AuthController | yes | 3 | ok |
| `GET /api/v1/auth/me` | AuthController | yes | prepare, 3 | ok |
| `POST /api/v1/auth/register` | AuthController | yes | 3 | ok |
| `POST /api/v1/auth/reset` | AuthController | yes | 3 | ok |
| `POST /api/v1/auth/verify` | AuthController | yes | 3 | ok |
| `GET /api/v1/owner/audit` | OwnerController | yes | 2, 11 | ok |
| `GET /api/v1/owner/audit/actions` | OwnerController | yes | 2 | ok |
| `GET /api/v1/owner/finance/agreements` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/agreements` | FinanceController | yes | 5, 7 | ok |
| `POST /api/v1/owner/finance/agreements/{id}/end` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/authors-owed` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/books/{id}` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/costs` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/costs` | FinanceController | yes | 5, 7 | ok |
| `PUT /api/v1/owner/finance/costs/{id}` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/exports/costs` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/exports/invoices` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/exports/royalties` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/exports/sales` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/exports/years/{year}` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/invoices` | FinanceController | yes | 2, 11 | ok |
| `POST /api/v1/owner/finance/invoices` | FinanceController | yes | 5, 7 | ok |
| `GET /api/v1/owner/finance/invoices/{id}` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/invoices/{id}/credit` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/invoices/{id}/payments` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/invoices/{id}/sent` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/overview` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/finance/payouts` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/payouts` | FinanceController | yes | 5, 7 | ok |
| `GET /api/v1/owner/finance/sales` | FinanceController | yes | 2 | ok |
| `POST /api/v1/owner/finance/sales` | FinanceController | yes | 5, 7 | ok |
| `GET /api/v1/owner/finance/years/{year}` | FinanceController | yes | 2 | ok |
| `GET /api/v1/owner/users` | OwnerController | yes | 2, 11 | ok |
| `POST /api/v1/owner/users/{id}/enabled` | OwnerController | yes | 2, 3 | ok |
| `POST /api/v1/owner/users/{id}/role` | OwnerController | yes | 2, 3 | ok |
| `GET /api/v1/public/authors` | PublicCatalogueController | yes | 2 | ok |
| `GET /api/v1/public/authors/{slug}` | PublicCatalogueController | yes | 2, 11 | ok |
| `GET /api/v1/public/books` | PublicCatalogueController | yes | 2, 11 | ok |
| `GET /api/v1/public/books/{slug}` | PublicCatalogueController | yes | 2, 11 | ok |
| `GET /api/v1/public/books/{slug}/preview/{page}` | PublicCatalogueController | yes | 2 | ok |
| `GET /api/v1/public/books/{slug}/related` | PublicCatalogueController | yes | 2, 11 | ok |
| `POST /api/v1/public/cart/price` | ShopController | yes | 5, 7 | ok |
| `GET /api/v1/public/config` | PublicSiteController | yes | 2 | ok |
| `POST /api/v1/public/contact` | PublicFormController | yes | 4 | ok |
| `GET /api/v1/public/files/{id}` | PublicCatalogueController | yes | 2 | ok |
| `GET /api/v1/public/genres` | PublicCatalogueController | yes | 2, 11 | ok |
| `GET /api/v1/public/home` | PublicSiteController | yes | 2, 11 | ok |
| `POST /api/v1/public/manuscripts` | PublicManuscriptController | yes | 4 | ok |
| `POST /api/v1/public/newsletter` | PublicNewsletterController | yes | 2 | ok |
| `POST /api/v1/public/newsletter/confirm` | PublicNewsletterController | yes | 4 | ok |
| `POST /api/v1/public/newsletter/unsubscribe` | PublicNewsletterController | yes | 4 | ok |
| `GET /api/v1/public/orders/{token}` | ShopController | yes | 2 | ok |
| `POST /api/v1/public/orders/{token}/pay` | ShopController | yes | 2 | ok |
| `GET /api/v1/public/pages/{slug}` | PublicContentController | yes | 2 | ok |
| `GET /api/v1/public/posts` | PublicContentController | yes | 2 | ok |
| `GET /api/v1/public/posts/{slug}` | PublicContentController | yes | 2 | ok |
| `POST /api/v1/public/quotes` | ShopController | yes | 4 | ok |
| `GET /api/v1/public/quotes/{token}` | ShopController | yes | 2 | ok |
| `POST /api/v1/public/quotes/{token}/order` | ShopController | yes | 2 | ok |
| `GET /api/v1/public/shipping-rates` | ShopController | yes | 2 | ok |
| `GET /api/v1/public/test-payments/{paymentId}` | TestPaymentController | no | — | out of scope (§2.8) |
| `POST /api/v1/public/test-payments/{paymentId}` | TestPaymentController | no | — | out of scope (§2.8) |
| `POST /api/v1/public/withdrawals` | ShopController | yes | 4 | ok |
| `POST /api/v1/public/withdrawals/check` | ShopController | yes | 5, 7 | ok |
| `POST /api/v1/webhooks/payments` | PaymentWebhookController | no | — | out of scope (§2.8) |
| `GET /api/v1/writer/documents` | WriterController | yes | 2 | ok |
| `GET /api/v1/writer/documents/{id}/file` | WriterController | yes | 2 | ok |
| `GET /api/v1/writer/notifications` | WriterController | yes | 2 | ok |
| `POST /api/v1/writer/notifications/read` | WriterController | yes | 5, 7 | ok |
| `POST /api/v1/writer/notifications/{id}/read` | WriterController | yes | 2 | ok |
| `GET /api/v1/writer/overview` | WriterController | yes | 2 | ok |
| `GET /api/v1/writer/projects` | WriterController | yes | 2 | ok |
| `GET /api/v1/writer/projects/{id}` | WriterController | yes | 2 | ok |
| `POST /api/v1/writer/projects/{id}/decision` | WriterController | yes | 2, 14 | ok |
| `GET /api/v1/writer/royalties` | WriterController | yes | 2 | ok |
| `GET /api/v1/writer/sales` | WriterController | yes | 2 | ok |
| `GET /robots.txt` | SitemapController | no | — | out of scope (§2.8) |
| `GET /sitemap.xml` | SitemapController | no | — | out of scope (§2.8) |

## Frontend routes

| What | Where | Tested | Phase | Result |
| --- | --- | --- | --- | --- |
| `/:lang` | app.routes.ts | yes | 9, 10, 11 | ok |
| `/:lang/about` | app.routes.ts | yes | 10 | ok |
| `/:lang/account` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/favourites` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/forgot` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/invitations` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/login` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/offers` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/orders` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/profile` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/register` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/reset` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/reviews` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/account/verify` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/audit` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/authors` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/authors/:id` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/books` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/books/:id` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/campaigns` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/campaigns/:id` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/discounts` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/documents` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/finance` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/finance/agreements` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/finance/books/:id` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/finance/costs` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/finance/invoices` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/finance/invoices/:id` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/finance/payouts` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/finance/reports` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/finance/sales` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/genres` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/mail` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/manuscripts` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/messages` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/newsletter` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/orders` | app.routes.ts | yes | 9, 10, 11 | ok |
| `/:lang/admin/orders/:id` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/pages` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/pages/:id` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/posts` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/posts/:id` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/projects` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/projects/:id` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/reviews` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/shipping` | app.routes.ts | yes | 10 | ok |
| `/:lang/admin/stock` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/users` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/admin/withdrawals` | app.routes.ts | yes | 10 | ok |
| `/:lang/authors` | app.routes.ts | yes | 10 | ok |
| `/:lang/authors/:slug` | app.routes.ts | yes | 10 | ok |
| `/:lang/books` | app.routes.ts | yes | 9, 10, 11 | ok |
| `/:lang/books/:slug` | app.routes.ts | yes | 9, 10, 11 | ok |
| `/:lang/cart` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/checkout` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/contact` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/news` | app.routes.ts | yes | 10 | ok |
| `/:lang/news/:slug` | app.routes.ts | yes | 10 | ok |
| `/:lang/newsletter/confirm` | app.routes.ts | yes | 10 | ok |
| `/:lang/newsletter/unsubscribe` | app.routes.ts | yes | 10 | ok |
| `/:lang/order/:token` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/pages/:slug` | app.routes.ts | yes | 10 | ok |
| `/:lang/publish` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/quote/:token` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/store` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/test-payment/:paymentId` | app.routes.ts | no | — | out of scope (§2.8) |
| `/:lang/withdrawal` | app.routes.ts | yes | 10 | ok |
| `/:lang/writer` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/writer/documents` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/writer/notifications` | app.routes.ts | yes | 10 | ok |
| `/:lang/writer/projects` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/writer/projects/:id` | app.routes.ts | yes | 9, 10, 14 | ok |
| `/:lang/writer/royalties` | app.routes.ts | yes | 9, 10 | ok |
| `/:lang/writer/sales` | app.routes.ts | yes | 10 | ok |

