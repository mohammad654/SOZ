import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
import { thisMonth, thisYear } from './finance/period';

/** The icon beside each tile of work, in the order the tiles stand. */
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
  ],
  template: `
    <h1>{{ 'admin.nav.dashboard' | transloco }}</h1>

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
      <ul class="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        @for (item of data.work; track item.key) {
          <li class="card card-framed card-still">
            <a [routerLink]="to(item.link)" class="no-grow block p-4">
              <span class="flex items-center gap-2 text-sm opacity-70">
                <soz-icon [name]="icon(item.key)" [size]="16" />
                {{ 'admin.work.' + item.key | transloco }}
              </span>
              <span class="numeric mt-2 block text-3xl" [class.font-semibold]="item.count > 0">
                {{ count(item.count) }}
              </span>
            </a>
          </li>
        }
      </ul>

      <div class="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <!-- Sales over time: the owner's, so it is asked for separately and only by an owner. -->
        @if (session.isOwner()) {
          <section class="card card-framed card-still p-5 xl:col-span-7">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="text-base">{{ 'admin.dashboard.salesOverview' | transloco }}</h2>
              <label class="flex items-center gap-2 text-sm">
                <span class="sr-only">{{ 'admin.dashboard.period' | transloco }}</span>
                <select
                  name="period"
                  [ngModel]="period()"
                  (ngModelChange)="choosePeriod($event)"
                  class="min-h-[40px] border border-line px-2 py-1 text-sm"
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
              <p class="numeric mt-3 text-3xl">{{ amount(money.netSales) }}</p>
              <p class="text-sm opacity-70">
                {{ count(money.copiesSold) }} {{ 'finance.copies' | transloco }}
              </p>
              <div class="mt-4 grid gap-6 lg:grid-cols-2">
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
              <a [routerLink]="to('/admin/finance')" class="link mt-4 inline-block text-sm">
                {{ 'admin.dashboard.toFinance' | transloco }}
              </a>
            }
          </section>
        }

        <!-- The shop's pipeline, in counts. No amount, so staff may read it. -->
        <section class="card card-framed card-still p-5 xl:col-span-5">
          <h2 class="text-base">{{ 'admin.dashboard.ordersByStatus' | transloco }}</h2>
          @if (statusSlices().length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noOrders' | transloco }}</p>
          } @else {
            <soz-donut-chart
              class="mt-4 block"
              [slices]="statusSlices()"
              [label]="'admin.dashboard.ordersByStatus' | transloco"
              [totalText]="count(orderTotal())"
              [totalLabel]="'admin.dashboard.orders' | transloco"
              [locale]="language.locale()"
            />
            <a [routerLink]="to('/admin/orders')" class="link mt-4 inline-block text-sm">
              {{ 'admin.nav.orders' | transloco }}
            </a>
          }
        </section>

        <!-- The last orders that came in. -->
        <section class="card card-framed card-still p-5 xl:col-span-7">
          <h2 class="text-base">{{ 'admin.dashboard.latestOrders' | transloco }}</h2>
          @if (data.latestOrders.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noOrders' | transloco }}</p>
          } @else {
            <table class="soz-table mt-4 w-full">
              <caption class="sr-only">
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
            <a [routerLink]="to('/admin/orders')" class="link mt-4 inline-block text-sm">
              {{ 'admin.dashboard.allOrders' | transloco }}
            </a>
          }
        </section>

        <!-- The titles that sell, in copies. What they earn is finance and is not shown here. -->
        <section class="card card-framed card-still p-5 xl:col-span-5">
          <h2 class="text-base">{{ 'admin.dashboard.topBooks' | transloco }}</h2>
          <p class="mt-1 text-sm opacity-70">{{ 'admin.dashboard.lastQuarter' | transloco }}</p>
          @if (data.topBooks.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noSales' | transloco }}</p>
          } @else {
            <ol class="mt-4 flex flex-col">
              @for (book of data.topBooks; track book.bookId; let i = $index) {
                <li class="flex items-center gap-3 border-b border-line py-2 last:border-0">
                  <span class="numeric w-5 text-sm opacity-70">{{ count(i + 1) }}</span>
                  <a
                    [routerLink]="to('/admin/books/' + book.bookId)"
                    class="link min-w-0 flex-1 truncate"
                    dir="auto"
                  >
                    {{ book.title }}
                  </a>
                  <span class="numeric text-sm whitespace-nowrap">
                    {{ count(book.copies) }} {{ 'finance.copies' | transloco }}
                  </span>
                </li>
              }
            </ol>
          }
        </section>

        <!-- Orders per day over a fortnight: counts, not money. -->
        <section class="card card-framed card-still p-5 xl:col-span-4">
          <h2 class="text-base">{{ 'admin.dashboard.ordersPerDay' | transloco }}</h2>
          <soz-bar-chart
            class="mt-3 block"
            [points]="dayPoints()"
            [label]="'admin.dashboard.ordersPerDay' | transloco"
            [unit]="'admin.dashboard.orders' | transloco"
            [kind]="'count'"
            [locale]="language.locale()"
            [height]="9"
          />
          <a [routerLink]="to('/admin/orders')" class="link mt-3 inline-block text-sm">
            {{ 'admin.dashboard.allOrders' | transloco }}
          </a>
        </section>

        <!-- The house itself: the catalogue and where the projects stand. -->
        <section class="card card-framed card-still p-5 xl:col-span-4">
          <h2 class="text-base">{{ 'admin.dashboard.house' | transloco }}</h2>
          <ul class="mt-3 flex flex-wrap gap-4">
            @for (item of data.house; track item.key) {
              <li>
                <a [routerLink]="to(item.link)" class="no-grow block">
                  <span class="flex items-center gap-1.5 text-sm opacity-70">
                    <soz-icon [name]="icon(item.key)" [size]="14" />
                    {{ 'admin.work.' + item.key | transloco }}
                  </span>
                  <span class="numeric text-xl">{{ count(item.count) }}</span>
                </a>
              </li>
            }
          </ul>
          <h3 class="mt-5 text-sm font-medium">{{ 'admin.dashboard.projects' | transloco }}</h3>
          @if (data.projectsPerPhase.length === 0) {
            <p class="mt-2 text-sm opacity-80">{{ 'admin.dashboard.noProjects' | transloco }}</p>
          } @else {
            <ul class="mt-2 flex flex-col">
              @for (phase of data.projectsPerPhase; track phase.phase) {
                <li class="flex items-center gap-3 py-1 text-sm">
                  <span class="w-32 shrink-0 truncate">{{ 'phase.' + phase.phase | transloco }}</span>
                  <span class="h-2 flex-1 bg-line" aria-hidden="true">
                    <span
                      class="block h-2 bg-cloth-text"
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
        <section class="card card-framed card-still p-5 xl:col-span-4">
          <h2 class="text-base">{{ 'admin.dashboard.lowStock' | transloco }}</h2>
          @if (data.lowStock.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.stockFine' | transloco }}</p>
          } @else {
            <ul class="mt-3 flex flex-col">
              @for (book of data.lowStock; track book.bookId) {
                <li class="flex items-center gap-3 border-b border-line py-2 last:border-0">
                  <a
                    [routerLink]="to('/admin/books/' + book.bookId)"
                    class="link min-w-0 flex-1 truncate"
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
            <a [routerLink]="to('/admin/stock')" class="link mt-4 inline-block text-sm">
              {{ 'admin.nav.stock' | transloco }}
            </a>
          }
        </section>

        <!-- Reviews waiting to be read, with the first words of what was written. -->
        <section class="card card-framed card-still p-5 xl:col-span-6">
          <h2 class="text-base">{{ 'admin.dashboard.reviewsToCheck' | transloco }}</h2>
          @if (data.latestReviews.length === 0) {
            <p class="mt-3 opacity-80">{{ 'admin.dashboard.noReviews' | transloco }}</p>
          } @else {
            <ul class="mt-3 flex flex-col">
              @for (review of data.latestReviews; track review.id) {
                <li class="border-b border-line py-2 last:border-0">
                  <div class="flex items-baseline justify-between gap-3">
                    <span class="min-w-0 truncate text-sm font-medium" dir="auto">
                      {{ review.reader }}
                    </span>
                    <span class="numeric shrink-0 text-sm opacity-70">
                      {{ 'admin.dashboard.stars' | transloco: { rating: count(review.rating) } }}
                    </span>
                  </div>
                  <p class="mt-0.5 truncate text-sm opacity-80" dir="auto">
                    {{ review.title || review.body }}
                  </p>
                  <p class="truncate text-xs opacity-70" dir="auto">{{ review.bookTitle }}</p>
                </li>
              }
            </ul>
            <a [routerLink]="to('/admin/reviews')" class="link mt-4 inline-block text-sm">
              {{ 'admin.nav.reviews' | transloco }}
            </a>
          }
        </section>

        <!-- How the house stands. The owner's alone, so it rides on the finance request. -->
        @if (session.isOwner()) {
          <section class="card card-framed card-still p-5 xl:col-span-6">
            <h2 class="text-base">{{ 'admin.dashboard.result' | transloco }}</h2>
            <p class="mt-1 text-sm opacity-70">{{ periodLabel() | transloco }}</p>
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
              <dl class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <dt class="text-sm opacity-70">{{ 'finance.costs' | transloco }}</dt>
                  <dd class="numeric text-xl">{{ amount(money.costs) }}</dd>
                </div>
                <div>
                  <dt class="text-sm opacity-70">{{ 'finance.royalties' | transloco }}</dt>
                  <dd class="numeric text-xl">{{ amount(money.royaltyEarned) }}</dd>
                </div>
                <div>
                  <dt class="text-sm opacity-70">{{ 'finance.result' | transloco }}</dt>
                  <dd class="numeric text-xl">{{ amount(money.result) }}</dd>
                </div>
                <div>
                  <dt class="text-sm opacity-70">{{ 'finance.invoicesOpen' | transloco }}</dt>
                  <dd class="numeric text-xl">{{ amount(money.invoicesOpen) }}</dd>
                </div>
                <div>
                  <dt class="text-sm opacity-70">{{ 'finance.owedToAuthors' | transloco }}</dt>
                  <dd class="numeric text-xl">{{ amount(money.owedToAuthors) }}</dd>
                </div>
                <div>
                  <dt class="text-sm opacity-70">{{ 'finance.netSales' | transloco }}</dt>
                  <dd class="numeric text-xl">{{ amount(money.netSales) }}</dd>
                </div>
              </dl>
              <a [routerLink]="to('/admin/finance/reports')" class="link mt-4 inline-block text-sm">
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
