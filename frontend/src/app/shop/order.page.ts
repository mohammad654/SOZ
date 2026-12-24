import { ChangeDetectionStrategy, Component, DOCUMENT, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap, tap } from 'rxjs';
import { AnalyticsService } from '../core/analytics.service';
import { ApiError } from '../core/api/api-error';
import { Order } from '../core/api/shop.models';
import { ShopApiService } from '../core/api/shop-api.service';
import { formatDateTime, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { StatusLabelComponent, StatusTone } from '../ui/status-label';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/** From this status on, the money has been received, so the order counts as a purchase. */
const PAID_STATUSES: readonly string[] = ['PAID', 'PACKED', 'SHIPPED', 'DELIVERED'];

/**
 * One order, reached by its own secret link, so a guest can follow it without an account (D-11).
 * This page only shows the status; it never sets one (§10).
 */
@Component({
  selector: 'soz-order-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    StatusLabelComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    @if (result.loading()) {
      <div class="shell py-16"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error()) {
      <div class="shell py-16">
        <soz-error-state
          [title]="'order.gone.title' | transloco"
          [description]="'order.gone.description' | transloco"
        />
      </div>
    } @else if (result.data(); as order) {
      <article class="shell max-w-3xl py-12">
        <header class="rule flex flex-wrap items-baseline justify-between gap-4 pb-4">
          <div>
            <h1>{{ 'order.title' | transloco }}</h1>
            <p class="numeric mt-1 text-sm opacity-70" dir="ltr">{{ order.number }}</p>
          </div>
          <soz-status [label]="'orderStatus.' + order.status | transloco" [tone]="tone(order.status)" />
        </header>

        <p class="mt-6 measure">{{ 'orderStatus.' + order.status + '.text' | transloco }}</p>

        @if (order.status === 'PENDING_PAYMENT') {
          <div class="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              class="min-h-[48px] bg-cloth px-6 py-3 text-gold"
              [disabled]="busy()"
              (click)="payAgain(order)"
            >
              {{ 'order.payNow' | transloco }}
            </button>
            @if (order.paymentDueAt) {
              <p class="text-sm opacity-70">
                {{ 'order.payBefore' | transloco: { moment: dateTime(order.paymentDueAt) } }}
              </p>
            }
          </div>
        }

        @if (problem()) {
          <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        @if (order.trackingCode) {
          <section class="mt-8 border border-line p-5">
            <h2 class="text-lg">{{ 'order.tracking' | transloco }}</h2>
            <p class="mt-2">
              {{ order.carrier }} ·
              <span class="numeric" dir="ltr">{{ order.trackingCode }}</span>
            </p>
          </section>
        }

        <table class="soz-table mt-10 w-full">
          <caption class="sr-only">{{ 'order.title' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'cart.book' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'book.quantity' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'cart.linePrice' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of order.lines; track line.title) {
              <tr>
                <td>
                  @if (line.slug) {
                    <a [routerLink]="['/', language.code(), 'books', line.slug]" class="underline" dir="auto">
                      {{ line.title }}
                    </a>
                  } @else {
                    <span dir="auto">{{ line.title }}</span>
                  }
                </td>
                <td class="numeric text-end">{{ line.quantity }}</td>
                <td class="numeric text-end">{{ money(line.lineTotal) }}</td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="2" class="text-start">{{ 'cart.shipping' | transloco }}</th>
              <td class="numeric text-end">{{ money(order.shippingAmount) }}</td>
            </tr>
            <tr class="text-xl">
              <th scope="row" colspan="2" class="text-start">{{ 'cart.total' | transloco }}</th>
              <td class="numeric text-end">{{ money(order.total) }}</td>
            </tr>
          </tfoot>
        </table>

        <section class="mt-10 grid gap-8 md:grid-cols-2">
          <div>
            <h2 class="text-lg">{{ 'quote.deliverTo' | transloco }}</h2>
            <p class="mt-2 whitespace-pre-line" dir="auto">{{ address(order) }}</p>
          </div>
          <div>
            <h2 class="text-lg">{{ 'order.dates' | transloco }}</h2>
            <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt class="opacity-70">{{ 'order.ordered' | transloco }}</dt>
              <dd>{{ dateTime(order.createdAt) }}</dd>
              @if (order.paidAt) {
                <dt class="opacity-70">{{ 'order.paid' | transloco }}</dt>
                <dd>{{ dateTime(order.paidAt) }}</dd>
              }
              @if (order.shippedAt) {
                <dt class="opacity-70">{{ 'order.shipped' | transloco }}</dt>
                <dd>{{ dateTime(order.shippedAt) }}</dd>
              }
              @if (order.deliveredAt) {
                <dt class="opacity-70">{{ 'order.delivered' | transloco }}</dt>
                <dd>{{ dateTime(order.deliveredAt) }}</dd>
              }
            </dl>
          </div>
        </section>

        @if (order.withdrawable) {
          <section class="mt-10 border-t-2 border-ink pt-6">
            <h2 class="text-lg">{{ 'withdrawal.title' | transloco }}</h2>
            <p class="mt-2 measure opacity-85">{{ 'withdrawal.fromOrder' | transloco }}</p>
            <a
              [routerLink]="['/', language.code(), 'withdrawal']"
              [queryParams]="{ number: order.number }"
              class="mt-4 inline-flex min-h-[48px] items-center border-2 border-ink px-6 py-3"
            >{{ 'withdrawal.start' | transloco }}</a>
          </section>
        }
      </article>
    }
  `,
})
export class OrderPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly shop = inject(ShopApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly analytics = inject(AnalyticsService);

  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => this.shop.order(params.get('token') ?? '')),
      tap((order) => this.countPurchase(order)),
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('order.title'),
        path: '/order',
        noindex: true,
      },
      this.language.code(),
    );
  }

  /** A paid order is counted once, and only when the visitor allowed Analytics (D-16). */
  private countPurchase(order: Order): void {
    if (PAID_STATUSES.includes(order.status)) {
      this.analytics.purchase(order);
    }
  }

  protected payAgain(order: Order): void {
    if (!order.token) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.shop.payAgain(order.token, null).subscribe({
      next: (answer) => {
        this.busy.set(false);
        if (answer.checkoutUrl) {
          this.document.defaultView?.location.assign(answer.checkoutUrl);
        }
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.problem.set(ApiError.from(cause).messageKey);
      },
    });
  }

  protected tone(status: string): StatusTone {
    switch (status) {
      case 'PAID':
      case 'DELIVERED':
        return 'done';
      case 'PENDING_PAYMENT':
      case 'PACKED':
      case 'SHIPPED':
        return 'progress';
      case 'CANCELLED':
      case 'EXPIRED':
      case 'REFUNDED':
        return 'attention';
      default:
        return 'neutral';
    }
  }

  protected address(order: Order): string {
    return [
      order.name,
      order.addressLine1,
      order.addressLine2,
      [order.postalCode, order.city].filter(Boolean).join('  '),
      this.transloco.translate('country.' + order.country),
    ]
      .filter((part) => part && String(part).trim().length > 0)
      .join('\n');
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
