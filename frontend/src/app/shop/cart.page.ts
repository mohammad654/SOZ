import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { Order } from '../core/api/shop.models';
import { ShopApiService } from '../core/api/shop-api.service';
import { CartService } from '../core/cart.service';
import { COUNTRIES, DEFAULT_COUNTRY } from '../core/countries';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent } from '../ui/states';

/**
 * The basket. It holds ids and quantities only; every amount on this page is the server's answer
 * to those ids, so a changed price can never be hidden in the browser (§9.4).
 */
@Component({
  selector: 'soz-cart-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, EmptyStateComponent],
  template: `
    <div class="shell max-w-4xl py-12">
      <h1>{{ 'cart.title' | transloco }}</h1>

      @if (cart.isEmpty()) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'cart.empty.title' | transloco"
          [description]="'cart.empty.description' | transloco"
        />
        <a [routerLink]="['/', language.code(), 'store']" class="mt-6 inline-block underline">
          {{ 'cart.toStore' | transloco }}
        </a>
      } @else {
        @if (problem()) {
          <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        @if (order(); as priced) {
          <table class="soz-table mt-8 w-full">
            <caption class="sr-only">{{ 'cart.title' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col" class="text-start">{{ 'cart.book' | transloco }}</th>
                <th scope="col" class="text-start">{{ 'book.quantity' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'cart.linePrice' | transloco }}</th>
                <th scope="col"><span class="sr-only">{{ 'action.delete' | transloco }}</span></th>
              </tr>
            </thead>
            <tbody>
              @for (line of priced.lines; track line.slug; let index = $index) {
                <tr>
                  <td>
                    @if (line.slug) {
                      <a [routerLink]="['/', language.code(), 'books', line.slug]" class="underline" dir="auto">
                        {{ line.title }}
                      </a>
                    } @else {
                      <span dir="auto">{{ line.title }}</span>
                    }
                    <span class="block text-sm opacity-70 numeric">{{ money(line.unitPrice) }}</span>
                  </td>
                  <td>
                    <label>
                      <span class="sr-only">{{ 'book.quantity' | transloco }}</span>
                      <input
                        type="number"
                        min="1"
                        max="99"
                        inputmode="numeric"
                        class="numeric min-h-[44px] w-20 border border-line px-2 py-1"
                        [ngModel]="line.quantity"
                        [ngModelOptions]="{ standalone: true }"
                        (ngModelChange)="setQuantity(index, $event)"
                      />
                    </label>
                  </td>
                  <td class="numeric text-end">{{ money(line.lineTotal) }}</td>
                  <td class="text-end">
                    <button type="button" class="min-h-[44px] underline" (click)="remove(index)">
                      {{ 'cart.remove' | transloco }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <div class="mt-8 grid gap-8 md:grid-cols-2">
            <form class="flex flex-col gap-4" (ngSubmit)="refresh()">
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">{{ 'cart.country' | transloco }}</span>
                <select
                  class="min-h-[44px] w-full border border-line px-3 py-2"
                  [(ngModel)]="country"
                  [ngModelOptions]="{ standalone: true }"
                  (ngModelChange)="refresh()"
                >
                  @for (option of countries; track option.code) {
                    <option [value]="option.code">{{ 'country.' + option.code | transloco }}</option>
                  }
                </select>
              </label>

              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">{{ 'cart.discount' | transloco }}</span>
                <input
                  class="min-h-[44px] w-full border border-line px-3 py-2"
                  [(ngModel)]="discountCode"
                  [ngModelOptions]="{ standalone: true }"
                  dir="ltr"
                />
              </label>
              <button type="submit" class="min-h-[44px] self-start border-2 border-ink px-5 py-2.5">
                {{ 'cart.recalculate' | transloco }}
              </button>
            </form>

            <dl class="flex flex-col gap-2 border-t-2 border-ink pt-4">
              <div class="flex justify-between gap-4">
                <dt>{{ 'cart.items' | transloco }}</dt>
                <dd class="numeric">{{ money(priced.itemsTotal) }}</dd>
              </div>
              @if (priced.discountAmount > 0) {
                <div class="flex justify-between gap-4">
                  <dt>{{ 'cart.discountApplied' | transloco: { code: priced.discountCode } }}</dt>
                  <dd class="numeric">−{{ money(priced.discountAmount) }}</dd>
                </div>
              }
              <div class="flex justify-between gap-4">
                <dt>{{ 'cart.shipping' | transloco }}</dt>
                <dd class="numeric">{{ money(priced.shippingAmount) }}</dd>
              </div>
              <div class="flex justify-between gap-4 border-t border-line pt-2 text-xl">
                <dt>{{ 'cart.total' | transloco }}</dt>
                <dd class="numeric">{{ money(priced.total) }}</dd>
              </div>
              <p class="text-sm opacity-70">
                {{ 'cart.vatIncluded' | transloco: { amount: money(priced.vatAmount) } }}
              </p>
              <a
                [routerLink]="['/', language.code(), 'checkout']"
                class="mt-4 inline-flex min-h-[48px] items-center justify-center bg-cloth px-6 py-3 text-gold"
              >{{ 'cart.toCheckout' | transloco }}</a>
              <p class="text-sm opacity-70">{{ 'cart.quoteFirst' | transloco }}</p>
            </dl>
          </div>
        }
      }
    </div>
  `,
})
export class CartPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly cart = inject(CartService);
  private readonly shop = inject(ShopApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly countries = COUNTRIES;
  protected country = DEFAULT_COUNTRY;
  protected discountCode = '';
  protected readonly order = signal<Order | null>(null);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('cart.title'),
        path: '/cart',
        noindex: true,
      },
      this.language.code(),
    );
    this.refresh();
  }

  protected refresh(): void {
    if (this.cart.isEmpty()) {
      this.order.set(null);
      return;
    }
    this.problem.set(null);
    this.shop.price(this.cart.lines(), this.country, this.discountCode.trim()).subscribe({
      next: (order) => this.order.set(order),
      error: (cause: unknown) => this.problem.set(ApiError.from(cause).messageKey),
    });
  }

  protected setQuantity(index: number, value: number): void {
    const line = this.cart.lines()[index];
    if (!line) {
      return;
    }
    this.cart.setQuantity(line.bookId, Math.trunc(Number(value) || 1));
    this.refresh();
  }

  protected remove(index: number): void {
    const line = this.cart.lines()[index];
    if (!line) {
      return;
    }
    this.cart.remove(line.bookId);
    this.refresh();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }
}
