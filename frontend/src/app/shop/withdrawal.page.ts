import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { WithdrawalFound, WithdrawalReceipt } from '../core/api/shop.models';
import { ShopApiService } from '../core/api/shop-api.service';
import { formatDateTime, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { ScrollAreaComponent } from '../ui/scroll-area';

/**
 * Withdrawal in two steps (D-10). Step one looks the order up, step two confirms it. The answer to
 * a wrong pair is always the same, so this page never tells anyone that an order number exists.
 */
@Component({
  selector: 'soz-withdrawal-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, ScrollAreaComponent],
  template: `
    <div class="shell max-w-2xl py-12">
      <h1>{{ 'withdrawal.title' | transloco }}</h1>
      <p class="mt-3 measure opacity-85">{{ 'withdrawal.intro' | transloco }}</p>

      @if (receipt(); as done) {
        <section class="mt-8 border-2 border-ink p-6" role="status">
          <h2 class="text-lg">{{ 'withdrawal.done.title' | transloco }}</h2>
          <p class="mt-2">
            {{
              'withdrawal.done.text'
                | transloco: { number: done.number, moment: dateTime(done.confirmedAt) }
            }}
          </p>
          <p class="mt-4 measure text-sm opacity-80">{{ 'withdrawal.done.next' | transloco }}</p>
        </section>
      } @else if (found(); as order) {
        <section class="mt-8">
          <h2 class="text-lg">{{ 'withdrawal.step2' | transloco }}</h2>
          <soz-scroll-area>
            <table class="soz-table mt-4 w-full">
            <caption class="sr-only">{{ 'withdrawal.step2' | transloco }}</caption>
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
            <td dir="auto">{{ line.title }}</td>
            <td class="numeric text-end">{{ line.quantity }}</td>
            <td class="numeric text-end">{{ money(line.lineTotal) }}</td>
            </tr>
            }
            </tbody>
            <tfoot>
            <tr class="text-lg">
            <th scope="row" colspan="2" class="text-start">{{ 'cart.total' | transloco }}</th>
            <td class="numeric text-end">{{ money(order.total) }}</td>
            </tr>
            </tfoot>
            </table>
          </soz-scroll-area>

          <form class="mt-8 flex flex-col gap-5" (ngSubmit)="confirm()">
            @if (problem()) {
              <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
                {{ problem() | transloco }}
              </p>
            }
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">
                {{ 'withdrawal.reason' | transloco }} ({{ 'form.optional' | transloco }})
              </span>
              <textarea
                name="reason"
                rows="3"
                maxlength="500"
                dir="auto"
                [(ngModel)]="reason"
                class="w-full border border-line px-3 py-2"
              ></textarea>
            </label>
            <p class="measure text-sm opacity-80">{{ 'withdrawal.confirmText' | transloco }}</p>
            <button type="submit" class="min-h-[48px] bg-cloth px-6 py-3 text-gold" [disabled]="busy()">
              {{ 'withdrawal.confirm' | transloco }}
            </button>
            <button type="button" class="min-h-[44px] self-start underline" (click)="startOver()">
              {{ 'action.cancel' | transloco }}
            </button>
          </form>
        </section>
      } @else {
        <form class="mt-8 flex flex-col gap-5" (ngSubmit)="check()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'withdrawal.orderNumber' | transloco }}</span>
            <input
              name="orderNumber"
              required
              dir="ltr"
              class="numeric min-h-[44px] w-full border border-line px-3 py-2"
              [(ngModel)]="orderNumber"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'form.email' | transloco }}</span>
            <input
              type="email"
              name="email"
              required
              dir="ltr"
              autocomplete="email"
              class="min-h-[44px] w-full border border-line px-3 py-2"
              [(ngModel)]="email"
            />
          </label>
          <button type="submit" class="min-h-[48px] bg-cloth px-6 py-3 text-gold" [disabled]="busy()">
            {{ 'withdrawal.find' | transloco }}
          </button>
        </form>

        <p class="mt-8 measure text-sm opacity-70">{{ 'withdrawal.rules' | transloco }}</p>
      }
    </div>
  `,
})
export class WithdrawalPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly shop = inject(ShopApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly route = inject(ActivatedRoute);

  protected orderNumber = this.route.snapshot.queryParamMap.get('number') ?? '';
  protected email = '';
  protected reason = '';
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly found = signal<WithdrawalFound | null>(null);
  protected readonly receipt = signal<WithdrawalReceipt | null>(null);

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('withdrawal.title'),
        description: this.transloco.translate('withdrawal.intro'),
        path: '/withdrawal',
      },
      this.language.code(),
    );
  }

  protected check(): void {
    this.busy.set(true);
    this.problem.set(null);
    this.shop.checkWithdrawal(this.orderNumber.trim(), this.email.trim()).subscribe({
      next: (order) => {
        this.busy.set(false);
        this.found.set(order);
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        const error = ApiError.from(cause);
        this.problem.set(error.status === 404 ? 'withdrawal.notFound' : error.messageKey);
      },
    });
  }

  protected confirm(): void {
    this.busy.set(true);
    this.problem.set(null);
    this.shop
      .confirmWithdrawal(this.orderNumber.trim(), this.email.trim(), this.reason.trim())
      .subscribe({
        next: (done) => {
          this.busy.set(false);
          this.receipt.set(done);
        },
        error: (cause: unknown) => {
          this.busy.set(false);
          this.problem.set(ApiError.from(cause).messageKey);
        },
      });
  }

  protected startOver(): void {
    this.found.set(null);
    this.reason = '';
    this.problem.set(null);
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
