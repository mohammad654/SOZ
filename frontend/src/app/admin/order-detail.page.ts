import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminOrderDetail } from '../core/api/admin.models';
import { DetailScreen, writeDetail } from '../core/write';
import { formatDateTime, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { StatusLabelComponent, StatusTone, orderStatusTone } from '../ui/status-label';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** One order: what was bought, what was paid, and the three things staff may change (§10). */
@Component({
  selector: 'soz-admin-order-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    StatusLabelComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (detail(); as detail) {
      <!-- The number, the status and the moment it was placed, on one banner. -->
      <header
        class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4"
      >
        <span class="d-block">
          <span class="eyebrow d-block mb-1">{{ 'admin.order.number' | transloco }}</span>
          <h1 class="mb-1 fs-2xl" dir="ltr">{{ detail.order.number }}</h1>
          <span class="d-block fs-sm opacity-70">{{ moment(detail.order.createdAt) }}</span>
        </span>
        <soz-status
          [label]="'orderStatus.' + detail.order.status | transloco"
          [tone]="tone(detail.order.status)"
        />
      </header>

      @if (problem()) {
        <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      <div class="row g-4 mt-0">
        <div class="col-12 col-xl-6">
          <section class="panel panel-round border border-line h-100 p-4">
            <h2 class="fs-base mb-3">{{ 'admin.order.customer' | transloco }}</h2>
            <p class="mb-0 fs-lg">{{ detail.order.name }}</p>
            <p class="mb-0 fs-sm opacity-70" dir="ltr">{{ detail.order.email }}</p>
            @if (detail.phone) {
              <p class="mb-0 fs-sm opacity-70" dir="ltr">{{ detail.phone }}</p>
            }
            <address class="mt-3 mb-0 fst-normal">
              @if (detail.addressLine1) {
                <span class="d-block">{{ detail.addressLine1 }}</span>
              }
              @if (detail.addressLine2) {
                <span class="d-block">{{ detail.addressLine2 }}</span>
              }
              <span class="d-block">{{ detail.postalCode }} {{ detail.city }}</span>
              <span class="d-block">{{ 'country.' + detail.order.country | transloco }}</span>
            </address>
            @if (detail.note) {
              <p class="mt-3 mb-0 fs-sm opacity-80">{{ detail.note }}</p>
            }
          </section>
        </div>

        <div class="col-12 col-xl-6">
          <section class="panel panel-round border border-line h-100 p-4">
            <h2 class="fs-base mb-3">{{ 'admin.order.money' | transloco }}</h2>
            <dl class="mb-0">
              <div class="d-flex justify-content-between gap-3 py-1">
                <dt class="fw-normal">{{ 'admin.order.itemsTotal' | transloco }}</dt>
                <dd class="numeric mb-0 text-end">{{ money(detail.itemsTotal) }}</dd>
              </div>
              <div class="d-flex justify-content-between gap-3 py-1">
                <dt class="fw-normal">{{ 'admin.order.shipping' | transloco }}</dt>
                <dd class="numeric mb-0 text-end">{{ money(detail.shippingAmount) }}</dd>
              </div>
              @if (detail.discountAmount > 0) {
                <div class="d-flex justify-content-between gap-3 py-1">
                  <dt class="fw-normal">{{ 'admin.order.discount' | transloco }}</dt>
                  <dd class="numeric mb-0 text-end">-{{ money(detail.discountAmount) }}</dd>
                </div>
              }
              <div class="d-flex justify-content-between gap-3 py-1">
                <dt class="fw-normal">{{ 'admin.order.vat' | transloco }}</dt>
                <dd class="numeric mb-0 text-end">{{ money(detail.vatAmount) }}</dd>
              </div>
              <div class="mt-2 d-flex justify-content-between gap-3 border-top border-line pt-2">
                <dt class="fw-bold">{{ 'admin.order.total' | transloco }}</dt>
                <dd class="numeric mb-0 text-end fs-xl fw-bold">{{ money(detail.order.total) }}</dd>
              </div>
            </dl>
            @if (detail.quoteExpiresAt || detail.paidAt || detail.shippedAt || detail.refundedAt) {
              <ul class="mt-3 mb-0 list-unstyled fs-sm opacity-80">
                @if (detail.quoteExpiresAt) {
                  <li>{{ 'admin.order.quoteExpires' | transloco }}: {{ moment(detail.quoteExpiresAt) }}</li>
                }
                @if (detail.paidAt) {
                  <li>{{ 'admin.order.paidAt' | transloco }}: {{ moment(detail.paidAt) }}</li>
                }
                @if (detail.shippedAt) {
                  <li>{{ 'admin.order.shippedAt' | transloco }}: {{ moment(detail.shippedAt) }}</li>
                }
                @if (detail.refundedAt) {
                  <li>{{ 'admin.order.refundedAt' | transloco }}: {{ moment(detail.refundedAt) }}</li>
                }
              </ul>
            }
          </section>
        </div>
      </div>

      <!-- What was bought, and what was paid for it: a table each, scrolling on a narrow screen. -->
      <h2 class="mt-8 fs-base">{{ 'admin.order.lines' | transloco }}</h2>
      <div class="table-card mt-3">
        <table class="soz-table w-100">
          <caption class="visually-hidden">{{ 'admin.order.lines' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.order.quantity' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.order.unitPrice' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.order.lineTotal' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of detail.lines; track line.id) {
              <tr>
                <td>{{ line.title }}</td>
                <td class="numeric text-end">{{ line.quantity }}</td>
                <td class="numeric text-end">{{ money(line.unitPrice) }}</td>
                <td class="numeric text-end">{{ money(line.lineTotal) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (detail.payments.length > 0) {
        <h2 class="mt-8 fs-base">{{ 'admin.order.payments' | transloco }}</h2>
        <div class="table-card mt-3">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.order.payments' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col" class="text-start">{{ 'admin.order.provider' | transloco }}</th>
                <th scope="col" class="text-start">{{ 'admin.order.status' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.order.total' | transloco }}</th>
                <th scope="col" class="text-start">{{ 'admin.order.placed' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (payment of detail.payments; track payment.id) {
                <tr>
                  <td dir="ltr">
                    {{ payment.provider }}
                    <span class="d-block fs-sm opacity-70">{{ payment.providerPaymentId }}</span>
                  </td>
                  <td dir="ltr">{{ payment.status }}</td>
                  <td class="numeric text-end">{{ money(payment.amount) }}</td>
                  <td>{{ moment(payment.createdAt) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <!-- The three things staff may change (§10), each on a card of its own. -->
      <div class="row g-4 mt-0">
        @if (detail.nextStatuses.length > 0) {
          <div class="col-12 col-xl-6">
            <form
              class="panel panel-round border border-line h-100 p-4"
              (ngSubmit)="changeStatus()"
            >
              <h2 class="fs-base mb-3">{{ 'admin.order.changeStatus' | transloco }}</h2>
              <div class="mb-3">
                <label class="form-label fs-sm fw-medium" for="order-status">
                  {{ 'admin.order.newStatus' | transloco }}
                </label>
                <select id="order-status" name="status" class="form-select" [(ngModel)]="status">
                  <option value="">{{ 'admin.filter.none' | transloco }}</option>
                  @for (value of detail.nextStatuses; track value) {
                    <option [value]="value">{{ 'orderStatus.' + value | transloco }}</option>
                  }
                </select>
              </div>
              <div class="mb-4">
                <label class="form-label fs-sm fw-medium" for="order-status-note">
                  {{ 'admin.order.note' | transloco }}
                </label>
                <input
                  id="order-status-note"
                  name="statusNote"
                  class="form-control"
                  [(ngModel)]="statusNote"
                />
              </div>
              <button type="submit" class="btn btn-primary" [disabled]="busy() || status === ''">
                {{ 'action.save' | transloco }}
              </button>
            </form>
          </div>
        }

        <div class="col-12 col-xl-6">
          <form class="panel panel-round border border-line h-100 p-4" (ngSubmit)="saveTracking()">
            <h2 class="fs-base mb-3">{{ 'admin.order.tracking' | transloco }}</h2>
            <div class="mb-3">
              <label class="form-label fs-sm fw-medium" for="order-carrier">
                {{ 'admin.order.carrier' | transloco }}
              </label>
              <select
                id="order-carrier"
                name="carrierChoice"
                class="form-select"
                [ngModel]="carrierChoice()"
                (ngModelChange)="carrierChoice.set($event)"
              >
                <option value="">{{ 'admin.filter.none' | transloco }}</option>
                @for (name of carrierOptions(); track name) {
                  <option [value]="name">{{ name }}</option>
                }
                <option value="*">{{ 'admin.order.carrierOther' | transloco }}</option>
              </select>
            </div>
            @if (carrierChoice() === '*') {
              <div class="mb-3">
                <label class="form-label fs-sm fw-medium" for="order-carrier-new">
                  {{ 'admin.order.carrierNew' | transloco }}
                </label>
                <input
                  id="order-carrier-new"
                  name="carrier"
                  class="form-control"
                  [(ngModel)]="carrier"
                />
              </div>
            }
            <div class="mb-4">
              <label class="form-label fs-sm fw-medium" for="order-tracking">
                {{ 'admin.order.trackingCode' | transloco }}
              </label>
              <input
                id="order-tracking"
                name="trackingCode"
                class="form-control"
                dir="ltr"
                [(ngModel)]="trackingCode"
              />
            </div>
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="busy() || carrierName() === '' || trackingCode.trim() === ''"
            >{{ 'action.save' | transloco }}</button>
          </form>
        </div>

        @if (canRefund()) {
          <div class="col-12">
            <form class="panel panel-round border border-line p-4" (ngSubmit)="refund()">
              <h2 class="fs-base mb-3">{{ 'admin.order.refund' | transloco }}</h2>
              <p class="measure fs-sm opacity-80">{{ 'admin.order.refund.text' | transloco }}</p>
              <div class="mb-4">
                <label class="form-label fs-sm fw-medium" for="order-refund-note">
                  {{ 'admin.order.note' | transloco }}
                </label>
                <input
                  id="order-refund-note"
                  name="refundNote"
                  class="form-control"
                  [(ngModel)]="refundNote"
                />
              </div>
              <button type="submit" class="btn btn-danger" [disabled]="busy()">
                {{ 'admin.order.refund.do' | transloco }}
              </button>
            </form>
          </div>
        }
      </div>
    }
  `,
})
export class AdminOrderDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  private readonly orderId = signal<string | null>(null);
  private readonly changed = signal<AdminOrderDetail | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const id = params.get('id') ?? '';
        this.orderId.set(id);
        this.changed.set(null);
        return this.api.order(id);
      }),
    ),
  );

  protected readonly detail = computed(() => this.changed() ?? this.result.data());
  protected readonly canRefund = computed(() => {
    const status = this.detail()?.order.status;
    return status === 'PAID' || status === 'PACKED' || status === 'SHIPPED' || status === 'DELIVERED';
  });

  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** Everything one write touches, in one place (see {@link writeDetail}). */
  private readonly screen: DetailScreen<AdminOrderDetail> = {
    busy: this.busy,
    problem: this.problem,
    changed: this.changed,
    saved: () => this.toasts.show(this.transloco.translate('admin.saved')),
  };
  /** The carriers used before, so the same name is chosen and not written twice. */
  protected readonly carriers = load(() => this.api.orderCarriers());

  /** What the choice stands on: a name from the list, or * for one that is not in it yet. */
  protected readonly carrierChoice = signal('');

  /** The list to choose from, with the order's own carrier in front if it is new. */
  protected readonly carrierOptions = computed(() => {
    const names = [...(this.carriers.data() ?? [])];
    const own = this.detail()?.order.carrier?.trim();
    if (own && !names.includes(own)) {
      names.unshift(own);
    }
    return names;
  });

  protected status = '';
  protected statusNote = '';
  protected carrier = '';
  protected trackingCode = '';
  protected refundNote = '';

  constructor() {
    // What the order already carries fills the form, so a tracking code is corrected and not
    // typed again from nothing.
    effect(() => {
      const order = this.result.data()?.order;
      if (!order) {
        return;
      }
      const name = order.carrier?.trim() ?? '';
      this.carrierChoice.set(name);
      this.carrier = name;
      this.trackingCode = order.trackingCode ?? '';
    });

    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.orders'), path: '/admin/orders', noindex: true },
      this.language.code(),
    );
  }

  protected changeStatus(): void {
    const id = this.orderId();
    if (id === null || this.status === '') {
      return;
    }
    this.run(this.api.changeOrderStatus(id, this.status, this.text(this.statusNote)), () => {
      this.status = '';
      this.statusNote = '';
    });
  }

  /** The carrier that will be saved: the one chosen, or the one written under "another". */
  protected carrierName(): string {
    return this.carrierChoice() === '*' ? this.carrier.trim() : this.carrierChoice().trim();
  }

  protected saveTracking(): void {
    const id = this.orderId();
    const name = this.carrierName();
    if (id === null || name === '' || this.trackingCode.trim() === '') {
      return;
    }
    this.run(this.api.setTracking(id, name, this.trackingCode.trim()), () => {
      this.carriers.reload();
      this.carrierChoice.set(name);
    });
  }

  protected refund(): void {
    const id = this.orderId();
    if (id === null) {
      return;
    }
    this.run(this.api.refund(id, this.text(this.refundNote)), () => {
      this.refundNote = '';
    });
  }

  private run(call: Observable<AdminOrderDetail>, after: () => void): void {
    writeDetail(call, this.screen, after);
  }

  private text(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }

  /** The colour a status is shown in, the same one the list of orders uses. */
  protected tone(status: string): StatusTone {
    return orderStatusTone(status);
  }
}
