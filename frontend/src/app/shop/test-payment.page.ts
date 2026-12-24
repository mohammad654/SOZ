import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { ShopApiService } from '../core/api/shop-api.service';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * The local test gateway, for work on this laptop only. It takes no money and asks for no card
 * details: it stands in for the page a real provider would show (guardrail 4).
 */
@Component({
  selector: 'soz-test-payment-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <div class="shell max-w-xl py-12">
      <p class="border-2 border-ink px-4 py-3 text-sm font-medium">
        {{ 'testPayment.warning' | transloco }}
      </p>
      <h1 class="mt-6">{{ 'testPayment.title' | transloco }}</h1>

      @if (result.loading()) {
        <soz-loading [label]="'state.loading' | transloco" />
      } @else if (result.error()) {
        <soz-error-state
          [title]="'testPayment.gone.title' | transloco"
          [description]="'testPayment.gone.description' | transloco"
        />
      } @else if (result.data(); as payment) {
        <dl class="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          <dt class="opacity-70">{{ 'testPayment.id' | transloco }}</dt>
          <dd class="numeric" dir="ltr">{{ payment.paymentId }}</dd>
          <dt class="opacity-70">{{ 'cart.total' | transloco }}</dt>
          <dd class="numeric">{{ money(payment.amount) }}</dd>
          <dt class="opacity-70">{{ 'testPayment.status' | transloco }}</dt>
          <dd>{{ payment.status }}</dd>
        </dl>

        <div class="mt-8 flex flex-wrap gap-4">
          @for (outcome of outcomes; track outcome) {
            <button
              type="button"
              class="min-h-[48px] border-2 border-ink px-6 py-3"
              [disabled]="busy()"
              (click)="decide(payment.paymentId, outcome)"
            >
              {{ 'testPayment.' + outcome | transloco }}
            </button>
          }
        </div>

        @if (payment.orderToken) {
          <a
            [routerLink]="['/', language.code(), 'order', payment.orderToken]"
            class="mt-8 inline-block underline"
          >{{ 'testPayment.toOrder' | transloco }}</a>
        }
      }
    </div>
  `,
})
export class TestPaymentPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly shop = inject(ShopApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly outcomes = ['paid', 'failed', 'cancelled'];
  protected readonly busy = signal(false);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => this.shop.testPayment(params.get('paymentId') ?? '')),
    ),
  );

  constructor() {
    inject(SeoService).set(
      { title: 'Test payment', path: '/test-payment', noindex: true },
      this.language.code(),
    );
  }

  protected decide(paymentId: string, outcome: string): void {
    this.busy.set(true);
    this.shop.decideTestPayment(paymentId, outcome).subscribe({
      next: () => {
        this.busy.set(false);
        this.result.reload();
      },
      error: () => this.busy.set(false),
    });
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }
}
