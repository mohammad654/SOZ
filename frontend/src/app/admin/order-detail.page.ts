import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminOrderDetail } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** One order: what was bought, what was paid, and the three things staff may change (§10). */
@Component({
  selector: 'soz-admin-order-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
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
      <h1 dir="ltr">{{ detail.order.number }}</h1>
      <p class="mt-2">
        {{ 'orderStatus.' + detail.order.status | transloco }} ·
        {{ moment(detail.order.createdAt) }}
      </p>

      @if (problem()) {
        <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      <div class="mt-8 grid gap-8 md:grid-cols-2">
        <section>
          <h2>{{ 'admin.order.customer' | transloco }}</h2>
          <p class="mt-3">{{ detail.order.name }}</p>
          <p dir="ltr">{{ detail.order.email }}</p>
          @if (detail.phone) {
            <p dir="ltr">{{ detail.phone }}</p>
          }
          <address class="mt-3 not-italic">
            @if (detail.addressLine1) {
              <span class="block">{{ detail.addressLine1 }}</span>
            }
            @if (detail.addressLine2) {
              <span class="block">{{ detail.addressLine2 }}</span>
            }
            <span class="block">{{ detail.postalCode }} {{ detail.city }}</span>
            <span class="block">{{ 'country.' + detail.order.country | transloco }}</span>
          </address>
          @if (detail.note) {
            <p class="mt-3 opacity-80">{{ detail.note }}</p>
          }
        </section>

        <section>
          <h2>{{ 'admin.order.money' | transloco }}</h2>
          <dl class="mt-3 grid grid-cols-2 gap-y-1">
            <dt>{{ 'admin.order.itemsTotal' | transloco }}</dt>
            <dd class="numeric text-end">{{ money(detail.itemsTotal) }}</dd>
            <dt>{{ 'admin.order.shipping' | transloco }}</dt>
            <dd class="numeric text-end">{{ money(detail.shippingAmount) }}</dd>
            @if (detail.discountAmount > 0) {
              <dt>{{ 'admin.order.discount' | transloco }}</dt>
              <dd class="numeric text-end">-{{ money(detail.discountAmount) }}</dd>
            }
            <dt>{{ 'admin.order.vat' | transloco }}</dt>
            <dd class="numeric text-end">{{ money(detail.vatAmount) }}</dd>
            <dt class="font-bold">{{ 'admin.order.total' | transloco }}</dt>
            <dd class="numeric text-end font-bold">{{ money(detail.order.total) }}</dd>
          </dl>
          @if (detail.quoteExpiresAt) {
            <p class="mt-3 text-sm">
              {{ 'admin.order.quoteExpires' | transloco }}: {{ moment(detail.quoteExpiresAt) }}
            </p>
          }
          @if (detail.paidAt) {
            <p class="text-sm">{{ 'admin.order.paidAt' | transloco }}: {{ moment(detail.paidAt) }}</p>
          }
          @if (detail.shippedAt) {
            <p class="text-sm">
              {{ 'admin.order.shippedAt' | transloco }}: {{ moment(detail.shippedAt) }}
            </p>
          }
          @if (detail.refundedAt) {
            <p class="text-sm">
              {{ 'admin.order.refundedAt' | transloco }}: {{ moment(detail.refundedAt) }}
            </p>
          }
        </section>
      </div>

      <h2 class="mt-12">{{ 'admin.order.lines' | transloco }}</h2>
      <table class="soz-table mt-4 w-full">
        <caption class="sr-only">{{ 'admin.order.lines' | transloco }}</caption>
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

      @if (detail.payments.length > 0) {
        <h2 class="mt-12">{{ 'admin.order.payments' | transloco }}</h2>
        <table class="soz-table mt-4 w-full">
          <caption class="sr-only">{{ 'admin.order.payments' | transloco }}</caption>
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
                  <span class="block text-sm opacity-70">{{ payment.providerPaymentId }}</span>
                </td>
                <td dir="ltr">{{ payment.status }}</td>
                <td class="numeric text-end">{{ money(payment.amount) }}</td>
                <td>{{ moment(payment.createdAt) }}</td>
              </tr>
            }
          </tbody>
        </table>
      }

      <div class="mt-12 grid gap-10 md:grid-cols-2">
        @if (detail.nextStatuses.length > 0) {
          <form class="flex flex-col gap-4 border-t border-line pt-6" (ngSubmit)="changeStatus()">
            <h2>{{ 'admin.order.changeStatus' | transloco }}</h2>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'admin.order.newStatus' | transloco }}</span>
              <select
                name="status"
                [(ngModel)]="status"
                class="min-h-[44px] border border-line px-3 py-2"
              >
                <option value="">{{ 'admin.filter.none' | transloco }}</option>
                @for (value of detail.nextStatuses; track value) {
                  <option [value]="value">{{ 'orderStatus.' + value | transloco }}</option>
                }
              </select>
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'admin.order.note' | transloco }}</span>
              <input name="statusNote" [(ngModel)]="statusNote" class="min-h-[44px] border border-line px-3 py-2" />
            </label>
            <div>
              <button
                type="submit"
                class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
                [disabled]="busy() || status === ''"
              >{{ 'action.save' | transloco }}</button>
            </div>
          </form>
        }

        <form class="flex flex-col gap-4 border-t border-line pt-6" (ngSubmit)="saveTracking()">
          <h2>{{ 'admin.order.tracking' | transloco }}</h2>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.order.carrier' | transloco }}</span>
            <input name="carrier" [(ngModel)]="carrier" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.order.trackingCode' | transloco }}</span>
            <input
              name="trackingCode"
              dir="ltr"
              [(ngModel)]="trackingCode"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <div>
            <button
              type="submit"
              class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
              [disabled]="busy() || carrier.trim() === '' || trackingCode.trim() === ''"
            >{{ 'action.save' | transloco }}</button>
          </div>
        </form>
      </div>

      @if (canRefund()) {
        <form class="mt-10 flex flex-col gap-4 border-t border-line pt-6" (ngSubmit)="refund()">
          <h2>{{ 'admin.order.refund' | transloco }}</h2>
          <p class="max-w-prose opacity-80">{{ 'admin.order.refund.text' | transloco }}</p>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.order.note' | transloco }}</span>
            <input name="refundNote" [(ngModel)]="refundNote" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <div>
            <button type="submit" class="min-h-[44px] border border-ink px-5 py-2" [disabled]="busy()">
              {{ 'admin.order.refund.do' | transloco }}
            </button>
          </div>
        </form>
      }
    }
  `,
})
export class AdminOrderDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  private readonly orderId = signal<number | null>(null);
  private readonly changed = signal<AdminOrderDetail | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const id = Number(params.get('id'));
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
  protected status = '';
  protected statusNote = '';
  protected carrier = '';
  protected trackingCode = '';
  protected refundNote = '';

  constructor() {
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

  protected saveTracking(): void {
    const id = this.orderId();
    if (id === null) {
      return;
    }
    this.run(this.api.setTracking(id, this.carrier.trim(), this.trackingCode.trim()), () => undefined);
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
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    call.subscribe({
      next: (detail) => {
        this.changed.set(detail);
        this.busy.set(false);
        after();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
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
}
