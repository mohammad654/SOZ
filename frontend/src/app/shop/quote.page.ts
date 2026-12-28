import { ChangeDetectionStrategy, Component, DOCUMENT, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { ShopApiService } from '../core/api/shop-api.service';
import { CartService } from '../core/cart.service';
import { formatDateTime, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ScrollAreaComponent } from '../ui/scroll-area';

/**
 * The quote (R5.4, D-12): a page of its own with a private link, a print layout and a date. The
 * button says in so many words that ordering costs money.
 */
@Component({
  selector: 'soz-quote-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent, ScrollAreaComponent],
  template: `
    @if (result.loading()) {
      <div class="shell section"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error()) {
      <div class="shell section">
        <soz-error-state
          [title]="'quote.gone.title' | transloco"
          [description]="'quote.gone.description' | transloco"
        />
      </div>
    } @else if (result.data(); as quote) {
      <article class="shell section-tight mw-3xl">
        <header class="rule d-flex flex-wrap align-items-baseline justify-content-between gap-4 pb-4">
          <div>
            <h1>{{ 'quote.title' | transloco }}</h1>
            <p class="numeric mt-1 fs-sm opacity-70" dir="ltr">{{ quote.number }}</p>
          </div>
          <p class="fs-sm opacity-70">
            {{ 'quote.validUntil' | transloco: { moment: dateTime(quote.quoteExpiresAt) } }}
          </p>
        </header>

        @if (expired(quote.quoteExpiresAt)) {
          <p class="mt-6 border-2 border-ink px-4 py-3">{{ 'quote.expired' | transloco }}</p>
        }

        <soz-scroll-area>
          <table class="soz-table mt-8 w-100">
          <caption class="visually-hidden">{{ 'quote.title' | transloco }}</caption>
          <thead>
          <tr>
          <th scope="col" class="text-start">{{ 'cart.book' | transloco }}</th>
          <th scope="col" class="text-end">{{ 'book.quantity' | transloco }}</th>
          <th scope="col" class="text-end">{{ 'quote.unitPrice' | transloco }}</th>
          <th scope="col" class="text-end">{{ 'cart.linePrice' | transloco }}</th>
          </tr>
          </thead>
          <tbody>
          @for (line of quote.lines; track line.title) {
          <tr>
          <td dir="auto">{{ line.title }}</td>
          <td class="numeric text-end">{{ line.quantity }}</td>
          <td class="numeric text-end">{{ money(line.unitPrice) }}</td>
          <td class="numeric text-end">{{ money(line.lineTotal) }}</td>
          </tr>
          }
          </tbody>
          <tfoot>
          <tr>
          <th scope="row" colspan="3" class="text-start">{{ 'cart.items' | transloco }}</th>
          <td class="numeric text-end">{{ money(quote.itemsTotal) }}</td>
          </tr>
          @if (quote.discountAmount > 0) {
          <tr>
          <th scope="row" colspan="3" class="text-start">
          {{ 'cart.discountApplied' | transloco: { code: quote.discountCode } }}
          </th>
          <td class="numeric text-end">−{{ money(quote.discountAmount) }}</td>
          </tr>
          }
          <tr>
          <th scope="row" colspan="3" class="text-start">{{ 'cart.shipping' | transloco }}</th>
          <td class="numeric text-end">{{ money(quote.shippingAmount) }}</td>
          </tr>
          <tr class="fs-xl">
          <th scope="row" colspan="3" class="text-start">{{ 'cart.total' | transloco }}</th>
          <td class="numeric text-end">{{ money(quote.total) }}</td>
          </tr>
          </tfoot>
          </table>
        </soz-scroll-area>

        <p class="mt-3 fs-sm opacity-70">
          {{ 'cart.vatIncluded' | transloco: { amount: money(quote.vatAmount) } }}
        </p>

        <section class="mt-10 d-grid gap-8 grid-md-2">
          <div>
            <h2 class="fs-lg">{{ 'quote.deliverTo' | transloco }}</h2>
            <p class="mt-2 text-preline" dir="auto">{{ address(quote) }}</p>
          </div>
          <div>
            <h2 class="fs-lg">{{ 'quote.contact' | transloco }}</h2>
            <p class="mt-2" dir="ltr">{{ quote.email }}</p>
            @if (quote.phone) {
              <p dir="ltr">{{ quote.phone }}</p>
            }
          </div>
        </section>

        @if (problem()) {
          <p class="mt-8 border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        <div class="mt-10 d-flex flex-wrap align-items-center gap-4 no-print">
          @if (quote.status === 'QUOTE' && !expired(quote.quoteExpiresAt)) {
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="busy()"
              (click)="orderAndPay(quote.token!)"
            >
              {{ 'quote.orderAndPay' | transloco }}
            </button>
          } @else if (quote.status !== 'QUOTE') {
            <a [routerLink]="['/', language.code(), 'order', quote.token]" class="link">
              {{ 'quote.toOrder' | transloco }}
            </a>
          }
          <button type="button" class="btn btn-outline border-ink" (click)="print()">
            {{ 'action.print' | transloco }}
          </button>
          <a [routerLink]="['/', language.code(), 'cart']" class="link">
            {{ 'quote.changeBasket' | transloco }}
          </a>
        </div>

        <p class="mt-6 measure fs-sm opacity-80 no-print">
          {{ 'quote.termsNotice' | transloco }}
          <a
            [routerLink]="['/', language.code(), 'pages', 'algemene-voorwaarden']"
            class="link"
          >{{ 'page.algemene-voorwaarden' | transloco }}</a>
        </p>

        <p class="mt-6 measure fs-sm opacity-70">{{ 'quote.note' | transloco }}</p>
      </article>
    }
  `,
})
export class QuotePageComponent {
  protected readonly language = inject(LanguageService);
  private readonly shop = inject(ShopApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly cart = inject(CartService);
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);

  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.shop.quote(params.get('token') ?? ''))),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('quote.title'),
        path: '/quote',
        noindex: true,
      },
      this.language.code(),
    );
  }

  /** Ordering and paying in one step, as the law wants the button to say. */
  protected orderAndPay(token: string): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.shop.placeOrder(token, null).subscribe({
      next: (order) => {
        this.busy.set(false);
        this.cart.clear();
        if (order.checkoutUrl) {
          this.document.defaultView?.location.assign(order.checkoutUrl);
        }
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.problem.set(ApiError.from(cause).messageKey);
      },
    });
  }

  protected print(): void {
    this.document.defaultView?.print();
  }

  protected expired(moment: string | null): boolean {
    return moment !== null && new Date(moment).getTime() < Date.now();
  }

  protected address(order: { name: string | null; addressLine1: string | null; addressLine2: string | null; postalCode: string | null; city: string | null; country: string }): string {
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
