import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BookSummary } from '../core/api/public.models';
import { PublicApiService } from '../core/api/public-api.service';
import { ShopApiService } from '../core/api/shop-api.service';
import { CartService } from '../core/cart.service';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { BookCardComponent } from '../ui/book-card';
import { ToastService } from '../ui/toast.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ScrollAreaComponent } from '../ui/scroll-area';

/**
 * The online store (R5.3): what can be ordered today. The books page shows everything, including
 * what is sold out or still to come; this page shows only what is on the shelf.
 */
@Component({
  selector: 'soz-store-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    BookCardComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    ScrollAreaComponent,
  ],
  template: `
    <div class="shell py-12">
      <div class="rule flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1>{{ 'store.title' | transloco }}</h1>
          <p class="mt-3 measure opacity-85">{{ 'store.intro' | transloco }}</p>
        </div>
        <a [routerLink]="['/', language.code(), 'cart']" class="underline">
          {{ 'nav.cart' | transloco }} ({{ cart.count() }})
        </a>
      </div>

      @if (books.loading()) {
        <soz-loading [label]="'state.loading' | transloco" />
      } @else if (books.error()) {
        <soz-error-state
          [title]="'state.error.title' | transloco"
          [description]="'state.error.description' | transloco"
          [retryLabel]="'action.retry' | transloco"
          (retry)="books.reload()"
        />
      } @else if (books.data(); as page) {
        @if (page.items.length === 0) {
          <soz-empty-state
            [title]="'store.empty.title' | transloco"
            [description]="'store.empty.description' | transloco"
          />
        } @else {
          <ul class="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            @for (book of page.items; track book.slug; let index = $index) {
              <li class="flex flex-col gap-3">
                <soz-book-card
                  [book]="card(book)"
                  [link]="['/', language.code(), 'books', book.slug]"
                  [eager]="index < 4"
                />
                <button
                  type="button"
                  class="min-h-[44px] border-2 border-ink px-4 py-2"
                  (click)="add(book)"
                >
                  {{ 'book.addToCart' | transloco }}
                </button>
              </li>
            }
          </ul>
        }
      }

      <section class="mt-16 border-t border-line pt-8">
        <h2>{{ 'store.shipping.title' | transloco }}</h2>
        @if (rates.data(); as list) {
          <soz-scroll-area>
            <table class="soz-table mt-4 w-full max-w-2xl">
            <caption class="sr-only">{{ 'store.shipping.title' | transloco }}</caption>
            <thead>
            <tr>
            <th scope="col" class="text-start">{{ 'store.shipping.zone' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'store.shipping.weight' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'store.shipping.cost' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'store.shipping.days' | transloco }}</th>
            </tr>
            </thead>
            <tbody>
            @for (rate of list; track rate.id) {
            <tr>
            <td>{{ 'zone.' + rate.zone | transloco }}</td>
            <td class="numeric text-end">{{ rate.maxWeightGrams / 1000 }} kg</td>
            <td class="numeric text-end">{{ money(rate.amount) }}</td>
            <td class="numeric text-end">{{ rate.deliveryDays }}</td>
            </tr>
            }
            </tbody>
            </table>
          </soz-scroll-area>
          @if (toConfirm(list)) {
            <p class="mt-3 measure text-sm opacity-70">{{ 'store.shipping.toConfirm' | transloco }}</p>
          }
        }
        <p class="mt-6 measure text-sm opacity-70">{{ 'store.returns' | transloco }}</p>
      </section>
    </div>
  `,
})
export class StorePageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly cart = inject(CartService);
  private readonly publicApi = inject(PublicApiService);
  private readonly shop = inject(ShopApiService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected readonly books = load(() => this.publicApi.books({ orderable: true, sort: 'newest' }));
  protected readonly rates = load(() => this.shop.shippingRates());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('store.seo.title'),
        description: this.transloco.translate('store.seo.description'),
        path: '/store',
      },
      this.language.code(),
    );
  }

  protected add(book: BookSummary): void {
    this.cart.add(book.id, 1);
    this.toasts.show(this.transloco.translate('book.added', { title: book.title }));
  }

  protected card(book: BookSummary) {
    return {
      slug: book.slug,
      title: book.title,
      titleLanguage: book.titleLanguage,
      authors: book.authors.map((author) => author.name).join(', '),
      coverUrl: book.coverUrl,
      price: formatMoney(book.salePrice ?? book.price, this.language.locale()),
      availability: book.availability,
    };
  }

  protected toConfirm(rates: readonly { toConfirm: boolean }[]): boolean {
    return rates.some((rate) => rate.toConfirm);
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }
}
