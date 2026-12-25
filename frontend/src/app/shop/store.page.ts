import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PublicApiService } from '../core/api/public-api.service';
import { ShopApiService } from '../core/api/shop-api.service';
import { CartService } from '../core/cart.service';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { BookCardComponent, toCardData } from '../ui/book-card';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ScrollAreaComponent } from '../ui/scroll-area';
import { PageHeadComponent } from '../ui/page-head';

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
    PageHeadComponent,
  ],
  template: `
    <soz-page-head
      [image]="'store-header'"
      [heading]="'store.title' | transloco"
      [intro]="'store.intro' | transloco"
      [eager]="true"
    />

    <div class="shell section-tight">
      <div class="rule-b d-flex justify-content-end pb-3.5">
        <a [routerLink]="['/', language.code(), 'cart']" class="btn btn-outline btn-sm border-line">
          {{ 'nav.cart' | transloco }} (<span class="numeric">{{ cart.count() }}</span>)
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
          <ul class="grid-books mt-8">
            @for (book of page.items; track book.slug; let index = $index) {
              <li>
                <soz-book-card
                  [book]="card(book)"
                  [link]="['/', language.code(), 'books', book.slug]"
                  [eager]="index < 5"
                />
              </li>
            }
          </ul>
        }
      }

      <section class="mt-20">
        <div class="section-head"><h2>{{ 'store.shipping.title' | transloco }}</h2></div>
        @if (rates.data(); as list) {
          <soz-scroll-area>
            <table class="soz-table mt-4 w-100 mw-2xl">
            <caption class="visually-hidden">{{ 'store.shipping.title' | transloco }}</caption>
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
            <p class="mt-3 measure fs-sm opacity-70">{{ 'store.shipping.toConfirm' | transloco }}</p>
          }
        }
        <p class="mt-6 measure fs-sm opacity-70">{{ 'store.returns' | transloco }}</p>
      </section>
    </div>
  `,
})
export class StorePageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly cart = inject(CartService);
  private readonly publicApi = inject(PublicApiService);
  private readonly shop = inject(ShopApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly books = load(() => this.publicApi.books({ orderable: true, sort: 'newest,desc' }));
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

  protected readonly card = toCardData;

  protected toConfirm(rates: readonly { toConfirm: boolean }[]): boolean {
    return rates.some((rate) => rate.toConfirm);
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }
}
