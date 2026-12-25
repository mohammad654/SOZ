import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminOrderRow } from '../core/api/admin.models';
import { formatDate, formatMoney, formatTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent, IconName } from '../ui/icon';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone, orderStatusTone } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** The sign on each tile of the orders history, beside its count. */
const TILE_ICONS: Readonly<Record<string, IconName>> = {
  '': 'list',
  QUOTE: 'pages',
  PENDING_PAYMENT: 'clock',
  PAID: 'card',
  PACKED: 'package',
  SHIPPED: 'truck',
  DELIVERED: 'check',
  CANCELLED: 'close',
  EXPIRED: 'alert',
  REFUNDED: 'return',
};

/**
 * Every order, newest first. A board of tiles across the top says how many stand in each status
 * and filters on one of them in a single click — the filter staff use most, as a tile and not as
 * a dropdown. The list itself is one sheet: who ordered, how it stands, what it cost.
 */
@Component({
  selector: 'soz-admin-orders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    IconComponent,
    PagerComponent,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NumberPipe,
  ],
  template: `
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1>{{ 'admin.nav.orders' | transloco }}</h1>
        @if (result.data(); as paged) {
          <p class="mt-1 text-sm opacity-70">
            {{ 'admin.order.found' | transloco: { count: paged.total | num } }}
          </p>
        }
      </div>
      <button type="button" class="btn btn-secondary btn-sm" (click)="refresh()">
        <soz-icon [name]="'return'" [size]="16" />
        {{ 'action.refresh' | transloco }}
      </button>
    </header>

    <!-- Orders history: how many orders stand in each status. A tile is also the filter on it. -->
    <h2 class="mt-8 text-base">{{ 'admin.order.history' | transloco }}</h2>
    <ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      @for (tab of tabs(); track tab.status) {
        <li>
          <button
            type="button"
            class="stat"
            [attr.aria-pressed]="query().status === tab.status"
            (click)="pick(tab.status)"
          >
            <span class="flex items-start justify-between gap-2">
              <span class="numeric text-2xl font-semibold">{{ (tab.count ?? 0) | num }}</span>
              <span [class]="markClass(tab.status)" aria-hidden="true">
                <soz-icon [name]="markIcon(tab.status)" [size]="14" />
              </span>
            </span>
            <span class="mt-1 block truncate text-sm opacity-70">
              {{ tab.status === '' ? ('admin.filter.all' | transloco) : ('orderStatus.' + tab.status | transloco) }}
            </span>
          </button>
        </li>
      }
    </ul>

    <div class="mt-8 flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-base">{{ 'admin.order.table' | transloco }}</h2>
      <form class="flex flex-wrap items-center gap-2" (ngSubmit)="apply()">
        <div class="relative grow sm:grow-0">
          <label class="sr-only" for="order-search">{{ 'admin.filter.search' | transloco }}</label>
          <soz-icon
            [name]="'search'"
            [size]="16"
            class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 opacity-60"
          />
          <input
            id="order-search"
            name="search"
            [(ngModel)]="searchDraft"
            class="field ps-9 sm:w-80"
            [placeholder]="'admin.order.searchHint' | transloco"
          />
        </div>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (query().search !== '' || query().status !== '') {
          <button type="button" class="btn btn-quiet btn-sm" (click)="clear()">
            {{ 'admin.filter.clear' | transloco }}
          </button>
        }
      </form>
    </div>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as paged) {
      @if (paged.items.length === 0) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'admin.order.empty.title' | transloco"
          [description]="'admin.order.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-full">
            <caption class="sr-only">{{ 'admin.nav.orders' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.order.number' | transloco }}</th>
                <th scope="col">{{ 'admin.order.customer' | transloco }}</th>
                <th scope="col">{{ 'admin.order.status' | transloco }}</th>
                <th scope="col">{{ 'admin.order.date' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.order.total' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.order.itemsTotal' | transloco }}</th>
                <th scope="col">{{ 'admin.order.shipping' | transloco }}</th>
                <th scope="col" class="text-end">
                  <span class="sr-only">{{ 'action.open' | transloco }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (order of paged.items; track order.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'orders', order.id]"
                      class="link font-semibold"
                      dir="ltr"
                    >{{ order.number }}</a>
                  </td>
                  <td>
                    <span class="flex items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(order) }}</span>
                      <span class="min-w-0">
                        <span class="block truncate">{{ order.name }}</span>
                        <span class="block truncate text-sm opacity-70" dir="ltr">{{ order.email }}</span>
                      </span>
                    </span>
                  </td>
                  <td>
                    <soz-status
                      [label]="'orderStatus.' + order.status | transloco"
                      [tone]="tone(order.status)"
                    />
                  </td>
                  <td class="whitespace-nowrap">
                    <span class="block">{{ date(order.createdAt) }}</span>
                    <span class="block text-sm opacity-70">{{ time(order.createdAt) }}</span>
                  </td>
                  <td class="numeric text-end font-semibold">{{ money(order.total) }}</td>
                  <td class="numeric text-end">{{ order.items | num }}</td>
                  <td class="text-sm">
                    @if (order.carrier) {
                      <span class="block">{{ order.carrier }}</span>
                      @if (order.trackingCode) {
                        <span class="block opacity-70" dir="ltr">{{ order.trackingCode }}</span>
                      }
                    } @else {
                      <span dir="ltr">{{ order.country }}</span>
                    }
                  </td>
                  <td class="text-end">
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'orders', order.id]"
                      class="btn btn-quiet btn-sm"
                    >{{ 'action.open' | transloco }}</a>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <soz-pager
          class="mt-8 block"
          [page]="paged.page"
          [totalPages]="paged.totalPages"
          [label]="'state.pager' | transloco"
          [previousLabel]="'action.previous' | transloco"
          [nextLabel]="'action.next' | transloco"
          [positionLabel]="
            'state.pagePosition' | transloco: { page: paged.page + 1 | num, total: paged.totalPages | num }
          "
          (goTo)="goTo($event)"
        />
      }
    }
  `,
})
export class AdminOrdersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  private readonly statuses = [
    'QUOTE',
    'PENDING_PAYMENT',
    'PAID',
    'PACKED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'EXPIRED',
    'REFUNDED',
  ];

  protected searchDraft = '';
  private readonly page = signal(0);
  protected readonly query = signal({ status: '', search: '' });

  protected readonly result = load(() =>
    this.api.orders(
      this.query().status === '' ? null : this.query().status,
      this.query().search === '' ? null : this.query().search,
      this.page(),
    ),
  );

  private readonly counts = load(() => this.api.orderCounts());

  /**
   * All, then every status an order stands in, in the order an order walks through them. A
   * status without orders is left out, except the one being filtered on, so the chip you just
   * clicked does not disappear from under the pointer, and the quotation, which the counts do
   * not carry because a quotation is not yet an order and is counted nowhere else either.
   */
  protected readonly tabs = computed(() => {
    const counts = this.counts.data() ?? [];
    const rows: { status: string; count: number | null }[] = [{ status: '', count: null }];
    for (const status of this.statuses) {
      const count = counts.find((row) => row.status === status)?.count ?? null;
      if (count !== null || status === 'QUOTE' || this.query().status === status) {
        rows.push({ status, count });
      }
    }
    return rows;
  });

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.orders'), path: '/admin/orders', noindex: true },
      this.language.code(),
    );
  }

  protected pick(status: string): void {
    this.page.set(0);
    this.query.set({ status, search: this.query().search });
    this.result.reload();
  }

  protected apply(): void {
    this.page.set(0);
    this.query.set({ status: this.query().status, search: this.searchDraft.trim() });
    this.result.reload();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.page.set(0);
    this.query.set({ status: '', search: '' });
    this.result.reload();
  }

  protected refresh(): void {
    this.result.reload();
    this.counts.reload();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected tone(status: string): StatusTone {
    return orderStatusTone(status);
  }

  /** Someone's initials, from the name they gave, and from their address if they gave none. */
  protected initials(order: AdminOrderRow): string {
    const parts = order.name.trim().split(/\s+/).filter(Boolean);
    const letters = parts.slice(0, 2).map((part) => part[0]);
    return (letters.length > 0 ? letters.join('') : order.email.slice(0, 1)).toUpperCase();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }

  protected time(value: string): string {
    return formatTime(value, this.language.locale());
  }

  /** The sign on a tile: the work the status stands for, never its colour alone (§7). */
  protected markIcon(status: string): IconName {
    return TILE_ICONS[status] ?? 'list';
  }

  protected markClass(status: string): string {
    const tone = status === '' ? 'neutral' : orderStatusTone(status);
    switch (tone) {
      case 'done':
        return 'stat-mark stat-ok';
      case 'progress':
        return 'stat-mark stat-info';
      case 'wait':
        return 'stat-mark stat-wait';
      case 'attention':
        return 'stat-mark stat-bad';
      default:
        return 'stat-mark';
    }
  }
}
