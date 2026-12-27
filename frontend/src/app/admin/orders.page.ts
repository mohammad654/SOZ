import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, concat } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { ApiError } from '../core/api/api-error';
import { AdminOrderDetail, AdminOrderRow } from '../core/api/admin.models';
import { formatDate, formatMoney, formatTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone, orderStatusTone } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** The sign on each tile of the orders history, beside its count. */
/**
 * The road of §10, as the API holds it: from a status, the steps an order may still take. The
 * row offers these and the status it already stands in, so a step the API would refuse is
 * never on the list. A status that is not here is the end of the road.
 */
const NEXT_STATUS: Readonly<Record<string, readonly string[]>> = {
  QUOTE: ['CANCELLED'],
  PENDING_PAYMENT: ['CANCELLED'],
  PAID: ['PACKED', 'REFUNDED'],
  PACKED: ['SHIPPED', 'REFUNDED'],
  SHIPPED: ['DELIVERED', 'REFUNDED'],
  DELIVERED: ['REFUNDED'],
};

const TILE_ICONS: Readonly<Record<string, IconName>> = {
  '': 'list',
  QUOTE: 'pages',
  PENDING_PAYMENT: 'clock',
  PAID: 'card',
  PACKED: 'package',
  SHIPPED: 'truck',
  DELIVERED: 'check-circle-fill',
  CANCELLED: 'x-circle-fill',
  EXPIRED: 'alert-fill',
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
    ModalComponent,
    PagerComponent,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NumberPipe,
  ],
  template: `
    <header class="d-flex flex-wrap align-items-end justify-content-between gap-4">
      <h1>{{ 'admin.nav.orders' | transloco }}</h1>
      <button type="button" class="btn btn-secondary btn-sm" (click)="refresh()">
        <soz-icon [name]="'return'" [size]="16" />
        {{ 'action.refresh' | transloco }}
      </button>
    </header>

    <!-- How many orders stand in each status. A tile is also the filter on it. -->
    <ul class="mt-8 d-grid grid-2 gap-3 grid-sm-3 grid-xl-6">
      @for (tab of tabs(); track tab.status) {
        <li>
          <button
            type="button"
            [class]="tileClass(tab.status)"
            [attr.aria-pressed]="query().status === tab.status"
            (click)="pick(tab.status)"
          >
            <span class="d-flex align-items-start justify-content-between gap-2">
              <span class="numeric fs-2xl fw-semibold">{{ (tab.count ?? 0) | num }}</span>
              <span [class]="markClass(tab.status)" aria-hidden="true">
                <soz-icon [name]="markIcon(tab.status)" [size]="32" />
              </span>
            </span>
            <span class="mt-1 d-block text-truncate fs-sm opacity-70">
              {{ tab.status === '' ? ('admin.filter.all' | transloco) : ('orderStatus.' + tab.status | transloco) }}
            </span>
          </button>
        </li>
      }
    </ul>

    <div class="mt-8 d-flex flex-wrap align-items-center justify-content-between gap-3">
      <h2 class="fs-base">{{ 'admin.order.table' | transloco }}</h2>
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <label class="d-flex align-items-center gap-2 fs-sm" for="order-size">
          {{ 'state.perPage' | transloco }}
        </label>
        <select
          id="order-size"
          name="size"
          class="form-select form-select-sm w-auto"
          [ngModel]="size()"
          (ngModelChange)="resize(+$event)"
        >
          @for (option of sizes; track option) {
            <option [value]="option">{{ option | num }}</option>
          }
        </select>
        <div class="position-relative grow flex-sm-grow-0">
          <label class="visually-hidden" for="order-search">{{ 'admin.filter.search' | transloco }}</label>
          <soz-icon
            [name]="'search'"
            [size]="16"
            class="pe-none position-absolute start-3 top-50 translate-middle-y opacity-60"
          />
          <input
            id="order-search"
            name="search"
            [(ngModel)]="searchDraft"
            class="form-control ps-9 w-sm-80"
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

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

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
          class="mt-8 d-block"
          [title]="'admin.order.empty.title' | transloco"
          [description]="'admin.order.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.orders' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.order.number' | transloco }}</th>
                <th scope="col">{{ 'admin.order.customer' | transloco }}</th>
                <th scope="col">{{ 'admin.order.status' | transloco }}</th>
                <th scope="col">{{ 'admin.order.date' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.order.total' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.order.itemsTotal' | transloco }}</th>
                <th scope="col">{{ 'admin.order.shipping' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.order.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (order of paged.items; track order.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'orders', order.id]"
                      class="link fw-semibold"
                      dir="ltr"
                    >{{ order.number }}</a>
                  </td>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(order) }}</span>
                      <span class="min-w-0">
                        <span class="d-block text-truncate">{{ order.name }}</span>
                        <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ order.email }}</span>
                      </span>
                    </span>
                  </td>
                  <td>
                    @if (editing() === order.id) {
                      <label class="visually-hidden" [for]="'row-status-' + order.id">
                        {{ 'admin.order.newStatus' | transloco }}
                      </label>
                      <select
                        [id]="'row-status-' + order.id"
                        class="form-select form-select-sm"
                        [ngModel]="draft().status"
                        [ngModelOptions]="{ standalone: true }"
                        [disabled]="nextStatuses(order).length === 1"
                        (ngModelChange)="patch({ status: $event })"
                      >
                        @for (status of nextStatuses(order); track status) {
                          <option [value]="status">{{ 'orderStatus.' + status | transloco }}</option>
                        }
                      </select>
                    } @else {
                      <soz-status
                        [label]="'orderStatus.' + order.status | transloco"
                        [tone]="tone(order.status)"
                      />
                    }
                  </td>
                  <td class="text-nowrap">
                    <span class="d-block">{{ date(order.createdAt) }}</span>
                    <span class="d-block fs-sm opacity-70">{{ time(order.createdAt) }}</span>
                  </td>
                  <td class="numeric text-end fw-semibold">{{ money(order.total) }}</td>
                  <td class="numeric text-end">{{ order.items | num }}</td>
                  <td class="fs-sm">
                    @if (editing() === order.id) {
                      <span class="d-grid gap-1">
                        <label class="visually-hidden" [for]="'row-carrier-' + order.id">
                          {{ 'admin.order.carrier' | transloco }}
                        </label>
                        <select
                          [id]="'row-carrier-' + order.id"
                          class="form-select form-select-sm"
                          [ngModel]="carrierNew() ? '*' : draft().carrier"
                          [ngModelOptions]="{ standalone: true }"
                          (ngModelChange)="pickCarrier($event)"
                        >
                          <option value="">{{ 'admin.filter.none' | transloco }}</option>
                          @for (name of carrierOptions(order); track name) {
                            <option [value]="name">{{ name }}</option>
                          }
                          <option value="*">{{ 'admin.order.carrierOther' | transloco }}</option>
                        </select>
                        @if (carrierNew()) {
                          <input
                            class="form-control form-control-sm"
                            [placeholder]="'admin.order.carrierNew' | transloco"
                            [attr.aria-label]="'admin.order.carrierNew' | transloco"
                            [ngModel]="draft().carrier"
                            [ngModelOptions]="{ standalone: true }"
                            (ngModelChange)="patch({ carrier: $event })"
                          />
                        }
                        <label class="visually-hidden" [for]="'row-tracking-' + order.id">
                          {{ 'admin.order.trackingCode' | transloco }}
                        </label>
                        <input
                          [id]="'row-tracking-' + order.id"
                          class="form-control form-control-sm"
                          dir="ltr"
                          [placeholder]="'admin.order.trackingCode' | transloco"
                          [ngModel]="draft().trackingCode"
                          [ngModelOptions]="{ standalone: true }"
                          (ngModelChange)="patch({ trackingCode: $event })"
                        />
                      </span>
                    } @else if (order.carrier) {
                      <span class="d-block">{{ order.carrier }}</span>
                      @if (order.trackingCode) {
                        <span class="d-block opacity-70" dir="ltr">{{ order.trackingCode }}</span>
                      }
                    } @else {
                      <span dir="ltr">{{ order.country }}</span>
                    }
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      @if (editing() === order.id) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-ok"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.save' | transloco"
                          [title]="'action.save' | transloco"
                          (click)="save(order)"
                        >
                          <soz-icon [name]="'check'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.cancel' | transloco"
                          [title]="'action.cancel' | transloco"
                          (click)="editing.set(null)"
                        >
                          <soz-icon [name]="'close'" [size]="20" />
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="btn-icon btn-icon-info"
                          [attr.aria-label]="'admin.order.details' | transloco"
                          [title]="'admin.order.details' | transloco"
                          (click)="shown.set(order)"
                        >
                          <soz-icon [name]="'eye'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon btn-icon-primary"
                          [attr.aria-label]="'action.edit' | transloco"
                          [title]="'action.edit' | transloco"
                          (click)="edit(order)"
                        >
                          <soz-icon [name]="'edit'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          [disabled]="(!canCancel(order) && !canDelete(order)) || busy()"
                          [attr.aria-label]="rowActionLabel(order) | transloco"
                          [title]="rowActionLabel(order) | transloco"
                          (click)="asked.set(order)"
                        >
                          <soz-icon [name]="'delete'" [size]="20" />
                        </button>
                      }
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <soz-pager
          class="mt-8 d-block"
          [page]="paged.page"
          [totalPages]="paged.totalPages"
          [label]="'state.pager' | transloco"
          (goTo)="goTo($event)"
        />
      }
    }

    <!-- The order on one sheet, without leaving the list. -->
    @if (shown(); as order) {
      <soz-modal
        [title]="'admin.order.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <!-- The number and the status stand across the top, the rest in pairs below. -->
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block">
            <span class="eyebrow d-block mb-1">{{ 'admin.order.number' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold" dir="ltr">{{ order.number }}</span>
          </span>
          <soz-status
            [label]="'orderStatus.' + order.status | transloco"
            [tone]="tone(order.status)"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.customer' | transloco }}</dt>
            <dd class="mb-0">
              <span class="d-block fs-lg">{{ order.name }}</span>
              <span class="d-block fs-sm opacity-70" dir="ltr">{{ order.email }}</span>
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.date' | transloco }}</dt>
            <dd class="mb-0">
              <span class="d-block fs-lg">{{ date(order.createdAt) }}</span>
              <span class="d-block fs-sm opacity-70">{{ time(order.createdAt) }}</span>
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.total' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl fw-semibold">{{ money(order.total) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.itemsTotal' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">{{ order.items | num }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.shipping' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">{{ order.carrier ?? order.country }}</dd>
          </div>
          @if (order.trackingCode) {
            <div class="panel panel-round border border-line p-4">
              <dt class="eyebrow mb-1">{{ 'admin.order.trackingCode' | transloco }}</dt>
              <dd class="mb-0 fs-lg" dir="ltr">{{ order.trackingCode }}</dd>
            </div>
          }
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'orders', order.id]"
          (click)="shown.set(null)"
        >{{ 'admin.order.openFull' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-primary btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- The sign at the end of a row asks first: it cancels while the road still allows it,
         and otherwise, for the owner and an order that was never paid, it removes. -->
    @if (asked(); as order) {
      <soz-modal
        [title]="rowActionLabel(order) | transloco"
        [closeLabel]="'action.close' | transloco"
        (closed)="asked.set(null)"
      >
        <p class="mb-0">
          {{
            (canCancel(order) ? 'admin.order.cancelText' : 'admin.order.deleteText')
              | transloco: { number: order.number }
          }}
        </p>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="asked.set(null)">
          {{ 'action.close' | transloco }}
        </button>
        <button
          modalFooter
          type="button"
          class="btn btn-danger btn-sm"
          [disabled]="busy()"
          (click)="confirm(order)"
        >
          {{ (canCancel(order) ? 'admin.order.cancelAsk' : 'admin.order.deleteAsk') | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class AdminOrdersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly statuses = [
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

  private readonly toasts = inject(ToastService);

  protected searchDraft = '';
  /** The order the detail sheet shows, the one whose cancellation is being asked for, and the
      row being edited in place, with the values under the pointer. */
  protected readonly shown = signal<AdminOrderRow | null>(null);
  protected readonly asked = signal<AdminOrderRow | null>(null);
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal({ status: '', carrier: '', trackingCode: '' });
  /** The carriers used before, so the row chooses a name instead of typing it again. */
  protected readonly carriers = load(() => this.api.orderCarriers());
  /** True while the row writes a carrier that is not on the list yet. */
  protected readonly carrierNew = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly page = signal(0);

  /** How many orders stand on one page; the shortest is the first. */
  protected readonly sizes = [10, 15, 20];
  protected readonly size = signal(10);
  protected readonly query = signal({ status: '', search: '' });

  protected readonly result = load(() =>
    this.api.orders(
      this.query().status === '' ? null : this.query().status,
      this.query().search === '' ? null : this.query().search,
      this.page(),
      this.size(),
    ),
  );

  private readonly counts = load(() => this.api.orderCounts());

  /**
   * All, then every status an order stands in, in the order an order walks through them. All
   * carries the sum, so the first tile says how many there are in total. A status without
   * orders is left out, except the one being filtered on, so the chip you just clicked does
   * not disappear from under the pointer, and the quotation, which must always be reachable.
   */
  protected readonly tabs = computed(() => {
    const counts = this.counts.data() ?? [];
    const all = counts.reduce((sum, row) => sum + row.count, 0);
    const rows: { status: string; count: number | null }[] = [{ status: '', count: all }];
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

  protected resize(size: number): void {
    this.size.set(size);
    this.page.set(0);
    this.result.reload();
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

  protected tileClass(status: string): string {
    const tone = this.tileTone(status);
    return tone === '' ? 'stat' : `stat stat-${tone}`;
  }

  protected markClass(status: string): string {
    const tone = this.tileTone(status);
    return tone === '' ? 'stat-mark' : `stat-mark stat-mark-${tone}`;
  }

  /** All orders read as the house colour; every status reads as the state it stands in. */
  private tileTone(status: string): string {
    if (status === '') {
      return 'primary';
    }
    switch (orderStatusTone(status)) {
      case 'done':
        return 'ok';
      case 'progress':
        return 'info';
      case 'wait':
        return 'wait';
      case 'attention':
        return 'bad';
      default:
        return '';
    }
  }

  /** The row opens where it stands: status and shipping become fields, the rest stays as it is. */
  protected edit(order: AdminOrderRow): void {
    this.problem.set(null);
    this.draft.set({
      status: order.status,
      carrier: order.carrier ?? '',
      trackingCode: order.trackingCode ?? '',
    });
    this.carrierNew.set(false);
    this.editing.set(order.id);
  }

  /** The names to choose from, with the order's own carrier in front if it is not on the list. */
  protected carrierOptions(order: AdminOrderRow): readonly string[] {
    const names = [...(this.carriers.data() ?? [])];
    const own = order.carrier?.trim();
    if (own && !names.includes(own)) {
      names.unshift(own);
    }
    return names;
  }

  /** A name from the list is taken as it stands; the last entry opens a field for a new one. */
  protected pickCarrier(value: string): void {
    this.carrierNew.set(value === '*');
    this.patch({ carrier: value === '*' ? '' : value });
  }

  protected patch(part: Partial<{ status: string; carrier: string; trackingCode: string }>): void {
    this.draft.set({ ...this.draft(), ...part });
  }

  /**
   * What the row changed, and only that: the shipment first, so a status of SHIPPED is saved
   * with its tracking already in place.
   */
  protected save(order: AdminOrderRow): void {
    if (this.busy()) {
      return;
    }
    const draft = this.draft();
    const carrier = draft.carrier.trim();
    const trackingCode = draft.trackingCode.trim();
    const calls: Observable<AdminOrderDetail>[] = [];
    if (carrier !== (order.carrier ?? '') || trackingCode !== (order.trackingCode ?? '')) {
      if (carrier === '') {
        this.problem.set('admin.order.carrierNeeded');
        return;
      }
      calls.push(this.api.setTracking(order.id, carrier, trackingCode));
    }
    if (draft.status !== order.status) {
      calls.push(this.api.changeOrderStatus(order.id, draft.status, null));
    }
    if (calls.length === 0) {
      this.editing.set(null);
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    concat(...calls).subscribe({
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.editing.set(null);
      },
      complete: () => {
        this.busy.set(false);
        this.editing.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
        this.refresh();
      },
    });
  }

  /**
   * Cancelling is a step on the road of §10, and the road only allows it before the money is
   * in: a quotation and an order waiting for payment. Once an order is paid it is refunded,
   * not cancelled, which is done on the order's own screen.
   */
  /** The status the row stands in, with the steps the road still allows from there. */
  protected nextStatuses(order: AdminOrderRow): readonly string[] {
    return [order.status, ...(NEXT_STATUS[order.status] ?? [])];
  }

  protected canCancel(order: AdminOrderRow): boolean {
    return ['QUOTE', 'PENDING_PAYMENT'].includes(order.status);
  }

  /**
   * Removing an order for good is the owner's alone, and only while no money has been taken:
   * the four statuses below are the ones an order can only reach unpaid. The API holds the
   * same rule, so a row that slips through is still refused.
   */
  protected canDelete(order: AdminOrderRow): boolean {
    return (
      this.session.isOwner() &&
      ['QUOTE', 'PENDING_PAYMENT', 'EXPIRED', 'CANCELLED'].includes(order.status)
    );
  }

  /** What the sign at the end of the row offers: cancelling while it can, else removing. */
  protected rowActionLabel(order: AdminOrderRow): string {
    return this.canCancel(order) ? 'admin.order.cancel' : 'admin.order.delete';
  }

  /**
   * The row's last action, taken only after a second, deliberate click: the cancellation while
   * the road allows it — the books go back and the trail stays — and otherwise, for the owner
   * and an order that was never paid, the removal.
   */
  protected confirm(order: AdminOrderRow): void {
    if (this.canCancel(order)) {
      this.cancel(order.id);
    } else {
      this.remove(order.id);
    }
  }

  protected remove(id: string): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteOrder(id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.order.removed'), 'done');
        this.refresh();
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected cancel(id: string): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.changeOrderStatus(id, 'CANCELLED', null).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
        this.refresh();
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }
}
