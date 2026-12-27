import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { FinanceApiService } from '../core/api/finance-api.service';
import { FinanceOverview } from '../core/api/finance.models';
import { formatDate, formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { BarChartComponent, BarPoint } from '../ui/bar-chart';
import { DonutChartComponent, DonutSlice } from '../ui/donut-chart';
import { IconComponent, IconName } from '../ui/icon';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { StatusLabelComponent, StatusTone, orderStatusTone } from '../ui/status-label';
import { AdminHeaderComponent, AdminTile, AdminTilesComponent } from './admin-ui';
import { thisMonth, thisYear } from './finance/period';

/** The icon beside each tile of work, in the order the tiles stand. */
/** The ground each tile of work reads on, in the order the tiles stand. */
const WORK_TONES: Readonly<Record<string, string>> = {
  ordersToSend: 'primary',
  openWithdrawals: 'bad',
  newManuscripts: 'info',
  openMessages: 'wait',
  reviewsToCheck: 'wait',
  lowStock: 'bad',
  books: 'ok',
  authors: 'info',
  projects: '',
};

const WORK_ICONS: Readonly<Record<string, IconName>> = {
  ordersToSend: 'package',
  openWithdrawals: 'return',
  newManuscripts: 'pages',
  openMessages: 'mail',
  reviewsToCheck: 'star',
  lowStock: 'alert',
  books: 'book',
  authors: 'users',
  projects: 'feather',
};

/**
 * The first admin screen: what is waiting today, how the shop is running, and — for the owner
 * alone — what the period earned and cost (R6.3, R7.8).
 *
 * Two requests fill it: the admin board, which staff may read and which carries no amount of
 * money, and the finance overview, which only an owner may ask for. They load apart, so a block
 * that fails leaves the rest of the screen standing.
 */
@Component({
  selector: 'soz-admin-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    BarChartComponent,
    DonutChartComponent,
    IconComponent,
    LoadingComponent,
    ErrorStateComponent,
    StatusLabelComponent,
    AdminHeaderComponent,
    AdminTilesComponent,
  ],
  template: `
    <!-- The name of the screen, with the refresh every admin screen carries. -->
    <soz-admin-header [title]="'admin.nav.dashboard' | transloco" (refresh)="refresh()" />

    @if (board.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (board.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="board.reload()"
      />
    } @else if (board.data(); as data) {
      <!-- What is waiting today. Every tile is the door to the screen where the work is done. -->
      <soz-admin-tiles [tiles]="workTiles()" (picked)="open($event)" />

      <div class="grid mt-4 gap-4">
        <!-- Sales over time: the owner's, so it is asked for separately and only by an owner. -->
        @if (session.isOwner()) {
          <section class="card card-still g-col-12 g-col-xl-7 p-5">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
              <h2 class="fs-base">{{ 'admin.dashboard.salesOverview' | transloco }}</h2>
              <label class="d-flex align-items-center gap-2 fs-sm">
                <span class="visually-hidden">{{ 'admin.dashboard.period' | transloco }}</span>
                <select
                  name="period"
                  [ngModel]="period()"
                  (ngModelChange)="choosePeriod($event)"
                  class="form-select form-select-sm w-auto"
                >
                  <option value="month">{{ 'admin.dashboard.thisMonth' | transloco }}</option>
                  <option value="year">{{ 'admin.dashboard.thisYear' | transloco }}</option>
                </select>
              </label>
            </div>
            @if (finance.loading()) {
              <soz-loading [label]="'state.loading' | transloco" />
            } @else if (finance.error()) {
              <soz-error-state
                [title]="'state.error.title' | transloco"
                [description]="'state.error.description' | transloco"
                [retryLabel]="'action.retry' | transloco"
                (retry)="finance.reload()"
              />
            } @else if (finance.data(); as money) {
              <p class="numeric mt-3 fs-3xl">{{ amount(money.netSales) }}</p>
              <p class="fs-sm opacity-70">
                {{ count(money.copiesSold) }} {{ 'finance.copies' | transloco }}
              </p>
              <div class="mt-4 d-grid gap-6 grid-lg-2">
                <soz-bar-chart
                  [points]="money.netSalesPerMonth"
                  [label]="'finance.chart.netSales' | transloco"
                  [unit]="'finance.unit.euro' | transloco"
                  [locale]="language.locale()"
                  [height]="9"
                />
                <soz-bar-chart
                  [points]="money.resultPerMonth"
                  [label]="'finance.chart.result' | transloco"
                  [unit]="'finance.unit.euro' | transloco"
                  [locale]="language.locale()"
                  [height]="9"
                />
              </div>
              <a [routerLink]="to('/admin/finance')" class="link mt-4 d-inline-block fs-sm">
                {{ 'admin.dashboard.toFinance' | transloco }}
              </a>
            }
          </section>
        }

        <!-- The shop's pipeline, in counts. No amount, so staff may read it. -->
        <section class="card card-still g-col-12 g-col-xl-5 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.ordersByStatus' | transloco }}</h2>
          @if (statusSlices().length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noOrders' | transloco }}</p>
          } @else {
            <soz-donut-chart
              class="mt-4 d-block"
              [slices]="statusSlices()"
              [label]="'admin.dashboard.ordersByStatus' | transloco"
              [totalText]="count(orderTotal())"
              [totalLabel]="'admin.dashboard.orders' | transloco"
              [locale]="language.locale()"
            />
            <a [routerLink]="to('/admin/orders')" class="link mt-4 d-inline-block fs-sm">
              {{ 'admin.nav.orders' | transloco }}
            </a>
          }
        </section>

        <!-- The last orders that came in. -->
        <section class="card card-still g-col-12 g-col-xl-7 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.latestOrders' | transloco }}</h2>
          @if (data.latestOrders.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noOrders' | transloco }}</p>
          } @else {
            <div class="table-card mt-4">
            <table class="soz-table w-100">
              <caption class="visually-hidden">
                {{ 'admin.dashboard.latestOrders' | transloco }}
              </caption>
              <thead>
                <tr>
                  <th scope="col" class="text-start">{{ 'admin.order.number' | transloco }}</th>
                  <th scope="col" class="text-start">{{ 'admin.order.date' | transloco }}</th>
                  <th scope="col" class="text-start">{{ 'admin.order.status' | transloco }}</th>
                  <th scope="col" class="text-end">{{ 'cart.total' | transloco }}</th>
                </tr>
              </thead>
              <tbody>
                @for (order of data.latestOrders; track order.id) {
                  <tr>
                    <td>
                      <a [routerLink]="to('/admin/orders/' + order.id)" class="link" dir="ltr">
                        {{ order.number }}
                      </a>
                    </td>
                    <td>{{ date(order.createdAt) }}</td>
                    <td>
                      <soz-status
                        [label]="'orderStatus.' + order.status | transloco"
                        [tone]="tone(order.status)"
                      />
                    </td>
                    <td class="numeric text-end">{{ amount(order.total) }}</td>
                  </tr>
                }
              </tbody>
            </table>
            </div>
            <a [routerLink]="to('/admin/orders')" class="link mt-4 d-inline-block fs-sm">
              {{ 'admin.dashboard.allOrders' | transloco }}
            </a>
          }
        </section>

        <!-- The titles that sell, in copies. What they earn is finance and is not shown here. -->
        <section class="card card-still g-col-12 g-col-xl-5 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.topBooks' | transloco }}</h2>
          <p class="mt-1 fs-sm opacity-70">{{ 'admin.dashboard.lastQuarter' | transloco }}</p>
          @if (data.topBooks.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noSales' | transloco }}</p>
          } @else {
            <ol class="mt-4 d-flex flex-column">
              @for (book of data.topBooks; track book.bookId; let i = $index) {
                <li class="d-flex align-items-center gap-3 border-bottom border-line py-2 last-border-0">
                  <span class="numeric w-5 fs-sm opacity-70">{{ count(i + 1) }}</span>
                  <a
                    [routerLink]="to('/admin/books/' + book.bookId)"
                    class="link min-w-0 flex-fill text-truncate"
                    dir="auto"
                  >
                    {{ book.title }}
                  </a>
                  <span class="numeric fs-sm text-nowrap">
                    {{ count(book.copies) }} {{ 'finance.copies' | transloco }}
                  </span>
                </li>
              }
            </ol>
          }
        </section>

        <!-- Orders per day over a fortnight: counts, not money. -->
        <section class="card card-still g-col-12 g-col-xl-4 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.ordersPerDay' | transloco }}</h2>
          <soz-bar-chart
            class="mt-3 d-block"
            [points]="dayPoints()"
            [label]="'admin.dashboard.ordersPerDay' | transloco"
            [unit]="'admin.dashboard.orders' | transloco"
            [kind]="'count'"
            [locale]="language.locale()"
            [height]="9"
          />
          <a [routerLink]="to('/admin/orders')" class="link mt-3 d-inline-block fs-sm">
            {{ 'admin.dashboard.allOrders' | transloco }}
          </a>
        </section>

        <!-- The house itself: the catalogue and where the projects stand. -->
        <section class="card card-still g-col-12 g-col-xl-4 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.house' | transloco }}</h2>
          <ul class="mt-3 d-flex flex-wrap gap-4">
            @for (item of data.house; track item.key) {
              <li>
                <a [routerLink]="to(item.link)" class="no-grow d-block">
                  <span class="d-flex align-items-center gap-1.5 fs-sm opacity-70">
                    <soz-icon [name]="icon(item.key)" [size]="14" />
                    {{ 'admin.work.' + item.key | transloco }}
                  </span>
                  <span class="numeric fs-xl">{{ count(item.count) }}</span>
                </a>
              </li>
            }
          </ul>
          <h3 class="mt-5 fs-sm fw-medium">{{ 'admin.dashboard.projects' | transloco }}</h3>
          @if (data.projectsPerPhase.length === 0) {
            <p class="mt-2 fs-sm opacity-80">{{ 'admin.dashboard.noProjects' | transloco }}</p>
          } @else {
            <ul class="mt-2 d-flex flex-column">
              @for (phase of data.projectsPerPhase; track phase.phase) {
                <li class="d-flex align-items-center gap-3 py-1 fs-sm">
                  <span class="w-32 flex-shrink-0 text-truncate">{{ 'phase.' + phase.phase | transloco }}</span>
                  <span class="h-2 flex-fill bg-line" aria-hidden="true">
                    <span
                      class="d-block h-2 bg-cloth-text"
                      [style.width.%]="share(phase.count, data.projectsPerPhase)"
                    ></span>
                  </span>
                  <span class="numeric w-8 text-end">{{ count(phase.count) }}</span>
                </li>
              }
            </ul>
          }
        </section>

        <!-- Books running low, so a reprint is ordered before the shelf is empty. -->
        <section class="card card-still g-col-12 g-col-xl-4 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.lowStock' | transloco }}</h2>
          @if (data.lowStock.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.stockFine' | transloco }}</p>
          } @else {
            <ul class="mt-3 d-flex flex-column">
              @for (book of data.lowStock; track book.bookId) {
                <li class="d-flex align-items-center gap-3 border-bottom border-line py-2 last-border-0">
                  <a
                    [routerLink]="to('/admin/books/' + book.bookId)"
                    class="link min-w-0 flex-fill text-truncate"
                    dir="auto"
                  >
                    {{ book.title }}
                  </a>
                  <soz-status
                    [label]="'admin.dashboard.inStock' | transloco: { count: count(book.stock) }"
                    [tone]="book.stock === 0 ? 'attention' : 'progress'"
                  />
                </li>
              }
            </ul>
            <a [routerLink]="to('/admin/stock')" class="link mt-4 d-inline-block fs-sm">
              {{ 'admin.nav.stock' | transloco }}
            </a>
          }
        </section>

        <!-- Reviews waiting to be read, with the first words of what was written. -->
        <section class="card card-still g-col-12 g-col-xl-6 p-5">
          <h2 class="fs-base">{{ 'admin.dashboard.reviewsToCheck' | transloco }}</h2>
          @if (data.latestReviews.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noReviews' | transloco }}</p>
          } @else {
            <ul class="mt-3 d-flex flex-column">
              @for (review of data.latestReviews; track review.id) {
                <li class="border-bottom border-line py-2 last-border-0">
                  <div class="d-flex align-items-baseline justify-content-between gap-3">
                    <span class="min-w-0 text-truncate fs-sm fw-medium" dir="auto">
                      {{ review.reader }}
                    </span>
                    <span class="numeric flex-shrink-0 fs-sm opacity-70">
                      {{ 'admin.dashboard.stars' | transloco: { rating: count(review.rating) } }}
                    </span>
                  </div>
                  <p class="mt-0.5 text-truncate fs-sm opacity-80" dir="auto">
                    {{ review.title || review.body }}
                  </p>
                  <p class="text-truncate fs-xs opacity-70" dir="auto">{{ review.bookTitle }}</p>
                </li>
              }
            </ul>
            <a [routerLink]="to('/admin/reviews')" class="link mt-4 d-inline-block fs-sm">
              {{ 'admin.nav.reviews' | transloco }}
            </a>
          }
        </section>

        <!-- How the house stands. The owner's alone, so it rides on the finance request. -->
        @if (session.isOwner()) {
          <section class="card card-still g-col-12 g-col-xl-6 p-5">
            <h2 class="fs-base">{{ 'admin.dashboard.result' | transloco }}</h2>
            <p class="mt-1 fs-sm opacity-70">{{ periodLabel() | transloco }}</p>
            @if (finance.loading()) {
              <soz-loading [label]="'state.loading' | transloco" />
            } @else if (finance.error()) {
              <soz-error-state
                [title]="'state.error.title' | transloco"
                [description]="'state.error.description' | transloco"
                [retryLabel]="'action.retry' | transloco"
                (retry)="finance.reload()"
              />
            } @else if (finance.data(); as money) {
              <dl class="mt-4 d-grid grid-2 gap-4 grid-sm-3">
                <div>
                  <dt class="fs-sm opacity-70">{{ 'finance.costs' | transloco }}</dt>
                  <dd class="numeric fs-xl">{{ amount(money.costs) }}</dd>
                </div>
                <div>
                  <dt class="fs-sm opacity-70">{{ 'finance.royalties' | transloco }}</dt>
                  <dd class="numeric fs-xl">{{ amount(money.royaltyEarned) }}</dd>
                </div>
                <div>
                  <dt class="fs-sm opacity-70">{{ 'finance.result' | transloco }}</dt>
                  <dd class="numeric fs-xl">{{ amount(money.result) }}</dd>
                </div>
                <div>
                  <dt class="fs-sm opacity-70">{{ 'finance.invoicesOpen' | transloco }}</dt>
                  <dd class="numeric fs-xl">{{ amount(money.invoicesOpen) }}</dd>
                </div>
                <div>
                  <dt class="fs-sm opacity-70">{{ 'finance.owedToAuthors' | transloco }}</dt>
                  <dd class="numeric fs-xl">{{ amount(money.owedToAuthors) }}</dd>
                </div>
                <div>
                  <dt class="fs-sm opacity-70">{{ 'finance.netSales' | transloco }}</dt>
                  <dd class="numeric fs-xl">{{ amount(money.netSales) }}</dd>
                </div>
              </dl>
              <a [routerLink]="to('/admin/finance/reports')" class="link mt-4 d-inline-block fs-sm">
                {{ 'admin.nav.reports' | transloco }}
              </a>
            }
          </section>
        }
      </div>
    }
  `,
})
export class AdminDashboardPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  private readonly api = inject(AdminApiService);
  private readonly financeApi = inject(FinanceApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  protected readonly board = load(() => this.api.dashboard());

  /**
   * The money of the year so far, asked for only when an owner is reading. Staff never send this
   * request, and the endpoint behind it would refuse them anyway (§11).
   */
  /** Which period the owner's two money blocks read, the month that runs or the year so far. */
  protected readonly period = signal<'month' | 'year'>('year');

  protected readonly finance = load<FinanceOverview | null>(() => {
    if (!this.session.isOwner()) {
      return of(null);
    }
    const span = this.period() === 'month' ? thisMonth() : thisYear();
    return this.financeApi.overview(span.from, span.to);
  });

  protected readonly periodLabel = computed(() =>
    this.period() === 'month' ? 'admin.dashboard.thisMonth' : 'admin.dashboard.thisYear',
  );

  protected readonly statusSlices = computed<DonutSlice[]>(() =>
    (this.board.data()?.ordersByStatus ?? []).map((row) => ({
      label: this.transloco.translate('orderStatus.' + row.status),
      value: row.count,
    })),
  );

  protected readonly orderTotal = computed(() =>
    (this.board.data()?.ordersByStatus ?? []).reduce((sum, row) => sum + row.count, 0),
  );

  /** What is waiting today, in the tiles every other admin screen wears. */
  protected readonly workTiles = computed<readonly AdminTile[]>(() =>
    (this.board.data()?.work ?? []).map((item) => ({
      key: item.key,
      label: this.transloco.translate('admin.work.' + item.key),
      count: item.count,
      icon: this.icon(item.key),
      tone: WORK_TONES[item.key] ?? '',
    })),
  );

  protected readonly dayPoints = computed<BarPoint[]>(() =>
    (this.board.data()?.ordersPerDay ?? []).map((row) => ({
      label: row.day,
      amount: row.count,
    })),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.menu'), path: '/admin', noindex: true },
      this.language.code(),
    );
  }

  protected refresh(): void {
    this.board.reload();
    if (this.session.isOwner()) {
      this.finance.reload();
    }
  }

  /** A tile of work is the door to its screen: the server sent the path with the count. */
  protected open(key: string): void {
    const item = (this.board.data()?.work ?? []).find((row) => row.key === key);
    if (item) {
      void this.router.navigate(this.to(item.link));
    }
  }

  /** The server sends a path such as /admin/orders; the language goes in front of it. */
  protected to(link: string): unknown[] {
    return ['/', this.language.code(), ...link.split('/').filter((part) => part !== '')];
  }

  protected choosePeriod(value: 'month' | 'year'): void {
    this.period.set(value);
    this.finance.reload();
  }

  protected icon(key: string): IconName {
    return WORK_ICONS[key] ?? 'list';
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }

  protected amount(value: number): string {
    return formatMoney(value, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }

  protected tone(status: string): StatusTone {
    return orderStatusTone(status);
  }

  /** A phase bar against the busiest phase, so a small phase is still visible. */
  protected share(value: number, all: readonly { count: number }[]): number {
    const most = all.reduce((top, row) => Math.max(top, row.count), 0);
    return most === 0 ? 0 : Math.max(2, Math.round((value / most) * 100));
  }
}
