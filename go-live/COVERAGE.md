# Soz go-live coverage

One row per endpoint and per route. Every phase fills in `Tested`, `Phase` and
`Result`. At the end of the run no row may be empty. Rebuild the rows with
`python3 -I go-live/coverage-gen.py`; it keeps the three filled-in columns.

Endpoints: 178. Routes: 76.

## API endpoints

| What | Where | Tested | Phase | Result |
| --- | --- | --- | --- | --- |
| `POST /api/v1/account/delete` | AccountController | no |  |  |
| `GET /api/v1/account/export` | AccountController | no |  |  |
| `GET /api/v1/account/favourites` | AccountController | no |  |  |
| `DELETE /api/v1/account/favourites/{bookId}` | AccountController | no |  |  |
| `POST /api/v1/account/favourites/{bookId}` | AccountController | no |  |  |
| `GET /api/v1/account/invitations` | AccountController | no |  |  |
| `PUT /api/v1/account/mail-choices` | AccountController | no |  |  |
| `GET /api/v1/account/offers` | AccountController | no |  |  |
| `GET /api/v1/account/orders` | AccountController | no |  |  |
| `GET /api/v1/account/orders/{number}` | AccountController | no |  |  |
| `GET /api/v1/account/overview` | AccountController | no |  |  |
| `POST /api/v1/account/password` | AccountController | no |  |  |
| `GET /api/v1/account/profile` | AccountController | no |  |  |
| `PUT /api/v1/account/profile` | AccountController | no |  |  |
| `GET /api/v1/account/reviews` | AccountController | no |  |  |
| `POST /api/v1/account/reviews` | AccountController | no |  |  |
| `DELETE /api/v1/account/reviews/{id}` | AccountController | no |  |  |
| `GET /api/v1/admin/authors` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/authors` | AdminCatalogueController | no |  |  |
| `DELETE /api/v1/admin/authors/{id}` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/authors/{id}` | AdminCatalogueController | no |  |  |
| `PUT /api/v1/admin/authors/{id}` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/books` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/books` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/books/counts` | AdminCatalogueController | no |  |  |
| `DELETE /api/v1/admin/books/{id}` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/books/{id}` | AdminCatalogueController | no |  |  |
| `PUT /api/v1/admin/books/{id}` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/books/{id}/preview` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/books/{id}/status` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/campaigns` | AdminMarketingController | no |  |  |
| `POST /api/v1/admin/campaigns` | AdminMarketingController | no |  |  |
| `DELETE /api/v1/admin/campaigns/{id}` | AdminMarketingController | no |  |  |
| `GET /api/v1/admin/campaigns/{id}` | AdminMarketingController | no |  |  |
| `PUT /api/v1/admin/campaigns/{id}` | AdminMarketingController | no |  |  |
| `POST /api/v1/admin/campaigns/{id}/send` | AdminMarketingController | no |  |  |
| `GET /api/v1/admin/dashboard` | AdminDashboardController | no |  |  |
| `GET /api/v1/admin/discounts` | AdminShopController | no |  |  |
| `POST /api/v1/admin/discounts` | AdminShopController | no |  |  |
| `DELETE /api/v1/admin/discounts/{id}` | AdminShopController | no |  |  |
| `PUT /api/v1/admin/discounts/{id}` | AdminShopController | no |  |  |
| `GET /api/v1/admin/documents` | AdminPublishingController | no |  |  |
| `POST /api/v1/admin/documents` | AdminPublishingController | no |  |  |
| `DELETE /api/v1/admin/documents/{id}` | AdminPublishingController | no |  |  |
| `POST /api/v1/admin/documents/{id}/visibility` | AdminPublishingController | no |  |  |
| `GET /api/v1/admin/files` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/files/documents` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/files/images` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/files/pdf` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/files/{id}/content` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/genres` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/genres` | AdminCatalogueController | no |  |  |
| `DELETE /api/v1/admin/genres/{id}` | AdminCatalogueController | no |  |  |
| `PUT /api/v1/admin/genres/{id}` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/mail` | AdminMarketingController | no |  |  |
| `POST /api/v1/admin/mail/{id}/retry` | AdminMarketingController | no |  |  |
| `GET /api/v1/admin/manuscripts` | AdminPublishingController | no |  |  |
| `DELETE /api/v1/admin/manuscripts/{id}` | AdminPublishingController | no |  |  |
| `POST /api/v1/admin/manuscripts/{id}/decision` | AdminPublishingController | no |  |  |
| `GET /api/v1/admin/messages` | AdminContentController | no |  |  |
| `DELETE /api/v1/admin/messages/{id}` | AdminContentController | no |  |  |
| `POST /api/v1/admin/messages/{id}/handled` | AdminContentController | no |  |  |
| `GET /api/v1/admin/newsletter` | AdminContentController | no |  |  |
| `POST /api/v1/admin/newsletter/{id}/unsubscribe` | AdminContentController | no |  |  |
| `GET /api/v1/admin/orders` | AdminShopController | no |  |  |
| `GET /api/v1/admin/orders/carriers` | AdminShopController | no |  |  |
| `GET /api/v1/admin/orders/counts` | AdminShopController | no |  |  |
| `DELETE /api/v1/admin/orders/{id}` | AdminShopController | no |  |  |
| `GET /api/v1/admin/orders/{id}` | AdminShopController | no |  |  |
| `POST /api/v1/admin/orders/{id}/refund` | AdminShopController | no |  |  |
| `POST /api/v1/admin/orders/{id}/status` | AdminShopController | no |  |  |
| `POST /api/v1/admin/orders/{id}/tracking` | AdminShopController | no |  |  |
| `GET /api/v1/admin/pages` | AdminContentController | no |  |  |
| `POST /api/v1/admin/pages` | AdminContentController | no |  |  |
| `GET /api/v1/admin/pages/{id}` | AdminContentController | no |  |  |
| `PUT /api/v1/admin/pages/{id}` | AdminContentController | no |  |  |
| `GET /api/v1/admin/posts` | AdminContentController | no |  |  |
| `POST /api/v1/admin/posts` | AdminContentController | no |  |  |
| `DELETE /api/v1/admin/posts/{id}` | AdminContentController | no |  |  |
| `GET /api/v1/admin/posts/{id}` | AdminContentController | no |  |  |
| `PUT /api/v1/admin/posts/{id}` | AdminContentController | no |  |  |
| `GET /api/v1/admin/projects` | AdminPublishingController | no |  |  |
| `POST /api/v1/admin/projects` | AdminPublishingController | no |  |  |
| `DELETE /api/v1/admin/projects/{id}` | AdminPublishingController | no |  |  |
| `GET /api/v1/admin/projects/{id}` | AdminPublishingController | no |  |  |
| `PUT /api/v1/admin/projects/{id}` | AdminPublishingController | no |  |  |
| `POST /api/v1/admin/projects/{id}/notes` | AdminPublishingController | no |  |  |
| `POST /api/v1/admin/projects/{id}/phase` | AdminPublishingController | no |  |  |
| `GET /api/v1/admin/reviews` | AdminContentController | no |  |  |
| `DELETE /api/v1/admin/reviews/{id}` | AdminContentController | no |  |  |
| `POST /api/v1/admin/reviews/{id}/decision` | AdminContentController | no |  |  |
| `GET /api/v1/admin/shipping` | AdminShopController | no |  |  |
| `POST /api/v1/admin/shipping` | AdminShopController | no |  |  |
| `PUT /api/v1/admin/shipping/{id}` | AdminShopController | no |  |  |
| `GET /api/v1/admin/stock` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/stock/movements` | AdminCatalogueController | no |  |  |
| `POST /api/v1/admin/stock/movements` | AdminCatalogueController | no |  |  |
| `GET /api/v1/admin/withdrawals` | AdminShopController | no |  |  |
| `POST /api/v1/admin/withdrawals/{id}/handled` | AdminShopController | no |  |  |
| `POST /api/v1/auth/forgot` | AuthController | no |  |  |
| `POST /api/v1/auth/login` | AuthController | part | prepare | ok: right and wrong password (DemoReaderSignsInIT); the rest in `login` |
| `POST /api/v1/auth/logout` | AuthController | no |  |  |
| `GET /api/v1/auth/me` | AuthController | part | prepare | ok: signed out and signed in (ApiStartsIT, DemoReaderSignsInIT); numeric id open (ID-01) |
| `POST /api/v1/auth/register` | AuthController | no |  |  |
| `POST /api/v1/auth/reset` | AuthController | no |  |  |
| `POST /api/v1/auth/verify` | AuthController | no |  |  |
| `GET /api/v1/owner/audit` | OwnerController | no |  |  |
| `GET /api/v1/owner/audit/actions` | OwnerController | no |  |  |
| `GET /api/v1/owner/finance/agreements` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/agreements` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/agreements/{id}/end` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/authors-owed` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/books/{id}` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/costs` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/costs` | FinanceController | no |  |  |
| `PUT /api/v1/owner/finance/costs/{id}` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/exports/costs` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/exports/invoices` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/exports/royalties` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/exports/sales` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/exports/years/{year}` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/invoices` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/invoices` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/invoices/{id}` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/invoices/{id}/credit` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/invoices/{id}/payments` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/invoices/{id}/sent` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/overview` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/payouts` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/payouts` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/sales` | FinanceController | no |  |  |
| `POST /api/v1/owner/finance/sales` | FinanceController | no |  |  |
| `GET /api/v1/owner/finance/years/{year}` | FinanceController | no |  |  |
| `GET /api/v1/owner/users` | OwnerController | no |  |  |
| `POST /api/v1/owner/users/{id}/enabled` | OwnerController | no |  |  |
| `POST /api/v1/owner/users/{id}/role` | OwnerController | no |  |  |
| `GET /api/v1/public/authors` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/authors/{slug}` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/books` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/books/{slug}` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/books/{slug}/preview/{page}` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/books/{slug}/related` | PublicCatalogueController | no |  |  |
| `POST /api/v1/public/cart/price` | ShopController | no |  |  |
| `GET /api/v1/public/config` | PublicSiteController | no |  |  |
| `POST /api/v1/public/contact` | PublicFormController | no |  |  |
| `GET /api/v1/public/files/{id}` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/genres` | PublicCatalogueController | no |  |  |
| `GET /api/v1/public/home` | PublicSiteController | no |  |  |
| `POST /api/v1/public/newsletter` | PublicNewsletterController | no |  |  |
| `POST /api/v1/public/newsletter/confirm` | PublicNewsletterController | no |  |  |
| `POST /api/v1/public/newsletter/unsubscribe` | PublicNewsletterController | no |  |  |
| `GET /api/v1/public/orders/{token}` | ShopController | no |  |  |
| `POST /api/v1/public/orders/{token}/pay` | ShopController | no |  |  |
| `GET /api/v1/public/pages/{slug}` | PublicContentController | no |  |  |
| `GET /api/v1/public/posts` | PublicContentController | no |  |  |
| `GET /api/v1/public/posts/{slug}` | PublicContentController | no |  |  |
| `POST /api/v1/public/quotes` | ShopController | no |  |  |
| `GET /api/v1/public/quotes/{token}` | ShopController | no |  |  |
| `POST /api/v1/public/quotes/{token}/order` | ShopController | no |  |  |
| `GET /api/v1/public/shipping-rates` | ShopController | no |  |  |
| `GET /api/v1/public/test-payments/{paymentId}` | TestPaymentController | no |  |  |
| `POST /api/v1/public/test-payments/{paymentId}` | TestPaymentController | no |  |  |
| `POST /api/v1/public/withdrawals` | ShopController | no |  |  |
| `POST /api/v1/public/withdrawals/check` | ShopController | no |  |  |
| `POST /api/v1/webhooks/payments` | PaymentWebhookController | no |  |  |
| `GET /api/v1/writer/documents` | WriterController | no |  |  |
| `GET /api/v1/writer/documents/{id}/file` | WriterController | no |  |  |
| `GET /api/v1/writer/notifications` | WriterController | no |  |  |
| `POST /api/v1/writer/notifications/read` | WriterController | no |  |  |
| `POST /api/v1/writer/notifications/{id}/read` | WriterController | no |  |  |
| `GET /api/v1/writer/overview` | WriterController | no |  |  |
| `GET /api/v1/writer/projects` | WriterController | no |  |  |
| `GET /api/v1/writer/projects/{id}` | WriterController | no |  |  |
| `POST /api/v1/writer/projects/{id}/decision` | WriterController | no |  |  |
| `GET /api/v1/writer/royalties` | WriterController | no |  |  |
| `GET /api/v1/writer/sales` | WriterController | no |  |  |
| `GET /robots.txt` | SitemapController | no |  |  |
| `GET /sitemap.xml` | SitemapController | no |  |  |

## Frontend routes

| What | Where | Tested | Phase | Result |
| --- | --- | --- | --- | --- |
| `/:lang` | app.routes.ts | no |  |  |
| `/:lang/about` | app.routes.ts | no |  |  |
| `/:lang/account` | app.routes.ts | no |  |  |
| `/:lang/account/favourites` | app.routes.ts | no |  |  |
| `/:lang/account/forgot` | app.routes.ts | no |  |  |
| `/:lang/account/invitations` | app.routes.ts | no |  |  |
| `/:lang/account/login` | app.routes.ts | no |  |  |
| `/:lang/account/offers` | app.routes.ts | no |  |  |
| `/:lang/account/orders` | app.routes.ts | no |  |  |
| `/:lang/account/profile` | app.routes.ts | no |  |  |
| `/:lang/account/register` | app.routes.ts | no |  |  |
| `/:lang/account/reset` | app.routes.ts | no |  |  |
| `/:lang/account/reviews` | app.routes.ts | no |  |  |
| `/:lang/account/verify` | app.routes.ts | no |  |  |
| `/:lang/admin` | app.routes.ts | no |  |  |
| `/:lang/admin/audit` | app.routes.ts | no |  |  |
| `/:lang/admin/authors` | app.routes.ts | no |  |  |
| `/:lang/admin/authors/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/books` | app.routes.ts | no |  |  |
| `/:lang/admin/books/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/campaigns` | app.routes.ts | no |  |  |
| `/:lang/admin/campaigns/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/discounts` | app.routes.ts | no |  |  |
| `/:lang/admin/documents` | app.routes.ts | no |  |  |
| `/:lang/admin/finance` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/agreements` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/books/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/costs` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/invoices` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/invoices/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/payouts` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/reports` | app.routes.ts | no |  |  |
| `/:lang/admin/finance/sales` | app.routes.ts | no |  |  |
| `/:lang/admin/genres` | app.routes.ts | no |  |  |
| `/:lang/admin/mail` | app.routes.ts | no |  |  |
| `/:lang/admin/manuscripts` | app.routes.ts | no |  |  |
| `/:lang/admin/messages` | app.routes.ts | no |  |  |
| `/:lang/admin/newsletter` | app.routes.ts | no |  |  |
| `/:lang/admin/orders` | app.routes.ts | no |  |  |
| `/:lang/admin/orders/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/pages` | app.routes.ts | no |  |  |
| `/:lang/admin/pages/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/posts` | app.routes.ts | no |  |  |
| `/:lang/admin/posts/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/projects` | app.routes.ts | no |  |  |
| `/:lang/admin/projects/:id` | app.routes.ts | no |  |  |
| `/:lang/admin/reviews` | app.routes.ts | no |  |  |
| `/:lang/admin/shipping` | app.routes.ts | no |  |  |
| `/:lang/admin/stock` | app.routes.ts | no |  |  |
| `/:lang/admin/users` | app.routes.ts | no |  |  |
| `/:lang/admin/withdrawals` | app.routes.ts | no |  |  |
| `/:lang/authors` | app.routes.ts | no |  |  |
| `/:lang/authors/:slug` | app.routes.ts | no |  |  |
| `/:lang/books` | app.routes.ts | no |  |  |
| `/:lang/books/:slug` | app.routes.ts | no |  |  |
| `/:lang/cart` | app.routes.ts | no |  |  |
| `/:lang/checkout` | app.routes.ts | no |  |  |
| `/:lang/contact` | app.routes.ts | no |  |  |
| `/:lang/news` | app.routes.ts | no |  |  |
| `/:lang/news/:slug` | app.routes.ts | no |  |  |
| `/:lang/newsletter/confirm` | app.routes.ts | no |  |  |
| `/:lang/newsletter/unsubscribe` | app.routes.ts | no |  |  |
| `/:lang/order/:token` | app.routes.ts | no |  |  |
| `/:lang/pages/:slug` | app.routes.ts | no |  |  |
| `/:lang/publish` | app.routes.ts | no |  |  |
| `/:lang/quote/:token` | app.routes.ts | no |  |  |
| `/:lang/store` | app.routes.ts | no |  |  |
| `/:lang/test-payment/:paymentId` | app.routes.ts | no |  |  |
| `/:lang/withdrawal` | app.routes.ts | no |  |  |
| `/:lang/writer` | app.routes.ts | no |  |  |
| `/:lang/writer/documents` | app.routes.ts | no |  |  |
| `/:lang/writer/notifications` | app.routes.ts | no |  |  |
| `/:lang/writer/projects` | app.routes.ts | no |  |  |
| `/:lang/writer/projects/:id` | app.routes.ts | no |  |  |
| `/:lang/writer/royalties` | app.routes.ts | no |  |  |
| `/:lang/writer/sales` | app.routes.ts | no |  |  |

