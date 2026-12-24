import { Routes } from '@angular/router';
import { ownerGuard, signedInGuard, staffGuard, writerGuard } from './core/guards';
import { languageGuard, rootLanguageRedirect } from './core/i18n/language.guard';

/**
 * Every address starts with the language: /nl, /ku, /ar, /en. A visitor who comes to / is sent
 * to the language of their browser, or to Dutch (§13, Phase 5).
 */
export const routes: Routes = [
  {
    path: '',
    canActivate: [rootLanguageRedirect],
    children: [],
  },
  {
    path: ':lang',
    canActivate: [languageGuard],
    loadComponent: () => import('./public/public-layout').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () => import('./public/home.page').then((m) => m.HomePageComponent),
      },
      {
        path: 'books',
        loadComponent: () => import('./public/books.page').then((m) => m.BooksPageComponent),
      },
      {
        path: 'books/:slug',
        loadComponent: () =>
          import('./public/book-detail.page').then((m) => m.BookDetailPageComponent),
      },
      {
        path: 'authors',
        loadComponent: () => import('./public/authors.page').then((m) => m.AuthorsPageComponent),
      },
      {
        path: 'authors/:slug',
        loadComponent: () =>
          import('./public/author-detail.page').then((m) => m.AuthorDetailPageComponent),
      },
      {
        path: 'publish',
        loadComponent: () => import('./public/publish.page').then((m) => m.PublishPageComponent),
      },
      {
        path: 'about',
        loadComponent: () => import('./public/about.page').then((m) => m.AboutPageComponent),
      },
      {
        path: 'news',
        loadComponent: () => import('./public/news.page').then((m) => m.NewsPageComponent),
      },
      {
        path: 'news/:slug',
        loadComponent: () =>
          import('./public/news-detail.page').then((m) => m.NewsDetailPageComponent),
      },
      {
        path: 'contact',
        loadComponent: () => import('./public/contact.page').then((m) => m.ContactPageComponent),
      },
      {
        path: 'pages/:slug',
        loadComponent: () => import('./public/written-page.page').then((m) => m.WrittenPageComponent),
      },
      {
        path: 'newsletter/confirm',
        loadComponent: () =>
          import('./public/newsletter-confirm.page').then((m) => m.NewsletterConfirmPageComponent),
      },
      {
        path: 'newsletter/unsubscribe',
        loadComponent: () =>
          import('./public/newsletter-unsubscribe.page').then(
            (m) => m.NewsletterUnsubscribePageComponent,
          ),
      },
      {
        path: 'store',
        loadComponent: () => import('./shop/store.page').then((m) => m.StorePageComponent),
      },
      {
        path: 'cart',
        loadComponent: () => import('./shop/cart.page').then((m) => m.CartPageComponent),
      },
      {
        path: 'checkout',
        loadComponent: () => import('./shop/checkout.page').then((m) => m.CheckoutPageComponent),
      },
      {
        path: 'quote/:token',
        loadComponent: () => import('./shop/quote.page').then((m) => m.QuotePageComponent),
      },
      {
        path: 'order/:token',
        loadComponent: () => import('./shop/order.page').then((m) => m.OrderPageComponent),
      },
      {
        path: 'withdrawal',
        loadComponent: () => import('./shop/withdrawal.page').then((m) => m.WithdrawalPageComponent),
      },
      {
        path: 'test-payment/:paymentId',
        loadComponent: () =>
          import('./shop/test-payment.page').then((m) => m.TestPaymentPageComponent),
      },
      {
        path: 'account/login',
        loadComponent: () => import('./account/login.page').then((m) => m.LoginPageComponent),
      },
      {
        path: 'account/register',
        loadComponent: () => import('./account/register.page').then((m) => m.RegisterPageComponent),
      },
      {
        path: 'account/verify',
        loadComponent: () => import('./account/verify.page').then((m) => m.VerifyPageComponent),
      },
      {
        path: 'account/forgot',
        loadComponent: () => import('./account/forgot.page').then((m) => m.ForgotPageComponent),
      },
      {
        path: 'account/reset',
        loadComponent: () => import('./account/reset.page').then((m) => m.ResetPageComponent),
      },
      {
        path: 'account',
        canActivate: [signedInGuard],
        loadComponent: () =>
          import('./account/account-layout').then((m) => m.AccountLayoutComponent),
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./account/overview.page').then((m) => m.AccountOverviewPageComponent),
          },
          {
            path: 'orders',
            loadComponent: () =>
              import('./account/orders.page').then((m) => m.AccountOrdersPageComponent),
          },
          {
            path: 'favourites',
            loadComponent: () =>
              import('./account/favourites.page').then((m) => m.AccountFavouritesPageComponent),
          },
          {
            path: 'offers',
            loadComponent: () =>
              import('./account/offers.page').then((m) => m.AccountOffersPageComponent),
          },
          {
            path: 'reviews',
            loadComponent: () =>
              import('./account/reviews.page').then((m) => m.AccountReviewsPageComponent),
          },
          {
            path: 'invitations',
            loadComponent: () =>
              import('./account/invitations.page').then((m) => m.AccountInvitationsPageComponent),
          },
          {
            path: 'profile',
            loadComponent: () =>
              import('./account/profile.page').then((m) => m.AccountProfilePageComponent),
          },
        ],
      },
      {
        path: 'writer',
        canActivate: [writerGuard],
        loadComponent: () => import('./writer/writer-layout').then((m) => m.WriterLayoutComponent),
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./writer/overview.page').then((m) => m.WriterOverviewPageComponent),
          },
          {
            path: 'projects',
            loadComponent: () =>
              import('./writer/projects.page').then((m) => m.WriterProjectsPageComponent),
          },
          {
            path: 'projects/:id',
            loadComponent: () =>
              import('./writer/project-detail.page').then((m) => m.WriterProjectPageComponent),
          },
          {
            path: 'sales',
            loadComponent: () =>
              import('./writer/sales.page').then((m) => m.WriterSalesPageComponent),
          },
          {
            path: 'royalties',
            loadComponent: () =>
              import('./writer/royalties.page').then((m) => m.WriterRoyaltiesPageComponent),
          },
          {
            path: 'documents',
            loadComponent: () =>
              import('./writer/documents.page').then((m) => m.WriterDocumentsPageComponent),
          },
          {
            path: 'notifications',
            loadComponent: () =>
              import('./writer/notifications.page').then(
                (m) => m.WriterNotificationsPageComponent,
              ),
          },
        ],
      },
      {
        path: 'admin',
        canActivate: [staffGuard],
        loadComponent: () => import('./admin/admin-layout').then((m) => m.AdminLayoutComponent),
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./admin/dashboard.page').then((m) => m.AdminDashboardPageComponent),
          },
          {
            path: 'orders',
            loadComponent: () =>
              import('./admin/orders.page').then((m) => m.AdminOrdersPageComponent),
          },
          {
            path: 'orders/:id',
            loadComponent: () =>
              import('./admin/order-detail.page').then((m) => m.AdminOrderDetailPageComponent),
          },
          {
            path: 'stock',
            loadComponent: () =>
              import('./admin/stock.page').then((m) => m.AdminStockPageComponent),
          },
          {
            path: 'discounts',
            loadComponent: () =>
              import('./admin/discounts.page').then((m) => m.AdminDiscountsPageComponent),
          },
          {
            path: 'shipping',
            loadComponent: () =>
              import('./admin/shipping.page').then((m) => m.AdminShippingPageComponent),
          },
          {
            path: 'withdrawals',
            loadComponent: () =>
              import('./admin/withdrawals.page').then((m) => m.AdminWithdrawalsPageComponent),
          },
          {
            path: 'books',
            loadComponent: () =>
              import('./admin/books.page').then((m) => m.AdminBooksPageComponent),
          },
          {
            path: 'books/:id',
            loadComponent: () =>
              import('./admin/book-edit.page').then((m) => m.AdminBookEditPageComponent),
          },
          {
            path: 'authors',
            loadComponent: () =>
              import('./admin/authors.page').then((m) => m.AdminAuthorsPageComponent),
          },
          {
            path: 'authors/:id',
            loadComponent: () =>
              import('./admin/author-edit.page').then((m) => m.AdminAuthorEditPageComponent),
          },
          {
            path: 'genres',
            loadComponent: () =>
              import('./admin/genres.page').then((m) => m.AdminGenresPageComponent),
          },
          {
            path: 'reviews',
            loadComponent: () =>
              import('./admin/reviews.page').then((m) => m.AdminReviewsPageComponent),
          },
          {
            path: 'projects',
            loadComponent: () =>
              import('./admin/projects.page').then((m) => m.AdminProjectsPageComponent),
          },
          {
            path: 'projects/:id',
            loadComponent: () =>
              import('./admin/project-detail.page').then((m) => m.AdminProjectDetailPageComponent),
          },
          {
            path: 'manuscripts',
            loadComponent: () =>
              import('./admin/manuscripts.page').then((m) => m.AdminManuscriptsPageComponent),
          },
          {
            path: 'documents',
            loadComponent: () =>
              import('./admin/documents.page').then((m) => m.AdminDocumentsPageComponent),
          },
          {
            path: 'posts',
            loadComponent: () =>
              import('./admin/posts.page').then((m) => m.AdminPostsPageComponent),
          },
          {
            path: 'posts/:id',
            loadComponent: () =>
              import('./admin/post-edit.page').then((m) => m.AdminPostEditPageComponent),
          },
          {
            path: 'pages',
            loadComponent: () =>
              import('./admin/pages.page').then((m) => m.AdminPagesPageComponent),
          },
          {
            path: 'pages/:id',
            loadComponent: () =>
              import('./admin/page-edit.page').then((m) => m.AdminPageEditPageComponent),
          },
          {
            path: 'messages',
            loadComponent: () =>
              import('./admin/messages.page').then((m) => m.AdminMessagesPageComponent),
          },
          {
            path: 'newsletter',
            loadComponent: () =>
              import('./admin/newsletter.page').then((m) => m.AdminNewsletterPageComponent),
          },
          {
            path: 'campaigns',
            loadComponent: () =>
              import('./admin/campaigns.page').then((m) => m.AdminCampaignsPageComponent),
          },
          {
            path: 'campaigns/:id',
            loadComponent: () =>
              import('./admin/campaign-edit.page').then((m) => m.AdminCampaignEditPageComponent),
          },
          {
            path: 'mail',
            loadComponent: () => import('./admin/mail.page').then((m) => m.AdminMailPageComponent),
          },
          {
            path: 'finance',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/overview.page').then((m) => m.FinanceOverviewPageComponent),
          },
          {
            path: 'finance/books/:id',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/book-result.page').then(
                (m) => m.FinanceBookResultPageComponent,
              ),
          },
          {
            path: 'finance/agreements',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/agreements.page').then(
                (m) => m.FinanceAgreementsPageComponent,
              ),
          },
          {
            path: 'finance/costs',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/costs.page').then((m) => m.FinanceCostsPageComponent),
          },
          {
            path: 'finance/sales',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/sales.page').then((m) => m.FinanceSalesPageComponent),
          },
          {
            path: 'finance/payouts',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/payouts.page').then((m) => m.FinancePayoutsPageComponent),
          },
          {
            path: 'finance/invoices',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/invoices.page').then((m) => m.FinanceInvoicesPageComponent),
          },
          {
            path: 'finance/invoices/:id',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/invoice-detail.page').then(
                (m) => m.FinanceInvoiceDetailPageComponent,
              ),
          },
          {
            path: 'finance/reports',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/finance/reports.page').then((m) => m.FinanceReportsPageComponent),
          },
          {
            path: 'users',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/users.page').then((m) => m.AdminUsersPageComponent),
          },
          {
            path: 'audit',
            canActivate: [ownerGuard],
            loadComponent: () =>
              import('./admin/audit.page').then((m) => m.AdminAuditPageComponent),
          },
        ],
      },
      {
        path: '**',
        loadComponent: () => import('./public/not-found.page').then((m) => m.NotFoundPageComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
