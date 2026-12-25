import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AccountApiService } from '../core/api/account-api.service';
import { FavouriteBook } from '../core/api/account.models';
import { CartService } from '../core/cart.service';
import { FavouritesService } from '../core/favourites.service';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { BookCoverComponent } from '../ui/book-cover';
import { ToastService } from '../ui/toast.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/** The books a reader wants to keep an eye on (R6.2). */
@Component({
  selector: 'soz-account-favourites-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    BookCoverComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'account.nav.favourites' | transloco }}</h1>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as books) {
      @if (books.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'account.favourites.empty.title' | transloco"
          [description]="'account.favourites.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 d-flex flex-column">
          @for (book of books; track book.slug) {
            <li class="d-flex flex-wrap align-items-center gap-6 border-bottom border-line py-5">
              <a [routerLink]="['/', language.code(), 'books', book.slug]" class="w-20 flex-shrink-0">
                <soz-book-cover
                  [title]="book.title"
                  [author]="book.authors"
                  [imageUrl]="book.coverUrl"
                  [language]="book.titleLanguage"
                  [width]="80"
                  [height]="120"
                />
              </a>
              <div class="grow">
                <a
                  [routerLink]="['/', language.code(), 'books', book.slug]"
                  class="title-link"
                  dir="auto"
                >{{ book.title }}</a>
                <p class="fs-sm opacity-70" dir="auto">{{ book.authors }}</p>
                <p class="fs-sm">{{ 'availability.' + book.availability | transloco }}</p>
              </div>
              <p class="numeric">{{ money(book.salePrice ?? book.price) }}</p>
              <div class="d-flex flex-wrap align-items-center gap-2">
                @if (book.availability === 'IN_STOCK') {
                  <button type="button" class="btn btn-primary btn-sm" (click)="add(book)">
                    {{ 'book.addToCart' | transloco }}
                  </button>
                }
                <button type="button" class="btn btn-quiet" (click)="remove(book.bookId)">
                  {{ 'account.favourites.remove' | transloco }}
                </button>
              </div>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class AccountFavouritesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly cart = inject(CartService);
  private readonly favourites = inject(FavouritesService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.favourites());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('account.nav.favourites'),
        path: '/account/favourites',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected add(book: FavouriteBook): void {
    this.cart.add(book.bookId, 1);
    this.toasts.show(this.transloco.translate('book.added', { title: book.title }));
  }

  /** The hearts on the cards read from the same list, so both stay in step. */
  protected remove(bookId: number): void {
    this.api.removeFavourite(bookId).subscribe({
      next: () => {
        this.favourites.forget(bookId);
        this.result.reload();
        this.toasts.show(this.transloco.translate('account.favourites.removed'));
      },
      error: () => this.toasts.show(this.transloco.translate('state.error.title'), 'problem'),
    });
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }
}
