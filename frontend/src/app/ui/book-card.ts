import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Availability, BookSummary } from '../core/api/public.models';
import { CartService } from '../core/cart.service';
import { FavouritesService } from '../core/favourites.service';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { BookCoverComponent } from './book-cover';
import { IconComponent } from './icon';
import { ToastService } from './toast.service';

export interface BookCardData {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly authors: string;
  readonly coverUrl: string | null;
  readonly coverAlt: string | null;
  readonly mockupUrl: string | null;
  readonly language: string;
  readonly isNew: boolean;
  readonly rtl: boolean;
  readonly price: number;
  readonly salePrice: number | null;
  readonly availability: Availability;
}

/** Everything a list of books shows, from the shape the public API answers with. */
export function toCardData(book: BookSummary): BookCardData {
  return {
    id: book.id,
    slug: book.slug,
    title: book.title,
    titleLanguage: book.titleLanguage,
    authors: book.authors.map((author) => author.name).join(', '),
    coverUrl: book.coverUrl,
    coverAlt: book.coverAlt,
    mockupUrl: book.mockupUrl,
    language: book.language,
    isNew: book.isNew,
    rtl: book.rtl,
    price: book.price,
    salePrice: book.salePrice,
    availability: book.availability,
  };
}

/**
 * One book in a list, and the only such card on the site: cover in a fixed 2:3, title over at
 * most two lines, the writer, the price with the old price beside it, and the two things a
 * visitor wants to do — keep it, or put it in the basket. The buttons are real buttons and are
 * there on a telephone too; they are never revealed by hovering alone.
 *
 * The cover is a link without a tab stop of its own, so the card is one stop and a screen
 * reader hears the title once.
 */
@Component({
  selector: 'soz-book-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, TranslocoPipe, BookCoverComponent, IconComponent],
  host: { class: 'd-block h-100' },
  template: `
    @if (layout() === 'list') {
      <article class="card media-card d-flex flex-row gap-5 p-4">
        <a [routerLink]="link()" class="media-shot w-24 flex-shrink-0 w-sm-28" tabindex="-1" aria-hidden="true">
          <soz-book-cover
            [title]="book().title"
            [author]="book().authors"
            [imageUrl]="book().coverUrl"
            [altText]="book().coverAlt"
            [language]="book().titleLanguage"
            [width]="112"
            [height]="168"
          />
        </a>
        <div class="d-flex min-w-0 grow flex-column gap-1">
          <p class="eyebrow">{{ 'language.' + book().language | transloco }}</p>
          <h3 class="fs-lg lh-sm" [attr.lang]="book().titleLanguage" [attr.dir]="direction()">
            <a [routerLink]="link()" class="title-link">{{ book().title }}</a>
          </h3>
          <p class="fs-sm opacity-80" [attr.dir]="direction()">{{ book().authors }}</p>
          <ng-container *ngTemplateOutlet="priceRow"></ng-container>
          <div class="mt-auto d-flex flex-wrap align-items-center gap-2 pt-3">
            <ng-container *ngTemplateOutlet="actions"></ng-container>
          </div>
        </div>
      </article>
    } @else {
      <article class="card media-card d-flex h-100 flex-column">
        <div class="position-relative">
          <a [routerLink]="link()" class="media-shot" tabindex="-1" aria-hidden="true">
            <soz-book-cover
              class="w-100"
              [title]="book().title"
              [author]="book().authors"
              [imageUrl]="book().coverUrl"
              [hoverImageUrl]="book().mockupUrl"
              [altText]="book().coverAlt"
              [language]="book().titleLanguage"
              [eager]="eager()"
            />
          </a>
          <!-- One badge at most, and in this order: sold out, then a sale, then newly out. -->
          @if (badge(); as mark) {
            <span class="badge position-absolute top-2 start-2" [class.badge-cloth]="mark.key === 'soldOut'">
              {{ mark.text }}
            </span>
          }
          <!-- The heart sits on the cover: a narrow card has no room for two buttons in a row. -->
          <button
            type="button"
            class="btn-icon position-absolute top-2 end-2"
            [attr.aria-pressed]="kept()"
            [attr.aria-label]="(kept() ? 'book.favourite.remove' : 'book.favourite') | transloco"
            [attr.title]="(kept() ? 'book.favourite.remove' : 'book.favourite') | transloco"
            (click)="toggleFavourite()"
          >
            <soz-icon [name]="kept() ? 'heart-filled' : 'heart'" />
          </button>
        </div>
        <div class="d-flex grow flex-column gap-1 p-3">
          <p class="eyebrow">{{ 'language.' + book().language | transloco }}</p>
          <h3
            class="text-clamp-2 fs-base lh-sm"
            [attr.lang]="book().titleLanguage"
            [attr.dir]="direction()"
          >
            <a [routerLink]="link()" class="title-link">{{ book().title }}</a>
          </h3>
          <p class="text-clamp-1 fs-sm opacity-80" [attr.dir]="direction()">{{ book().authors }}</p>
          <ng-container *ngTemplateOutlet="priceRow"></ng-container>
          <div class="mt-auto pt-3">
            @if (book().availability === 'IN_STOCK') {
              <button type="button" class="btn btn-primary btn-sm w-100" (click)="addToCart()">
                <soz-icon name="bag" [size]="16" />
                {{ 'book.addToCart' | transloco }}
              </button>
            } @else {
              <a [routerLink]="link()" class="btn btn-outline btn-sm w-100 border-line">
                {{ 'home.hero.details' | transloco }}
              </a>
            }
          </div>
        </div>
      </article>
    }

    <ng-template #priceRow>
      <p class="mt-1 d-flex flex-wrap align-items-baseline gap-2 fs-sm">
        <span class="numeric fw-semibold">{{ money(book().salePrice ?? book().price) }}</span>
        @if (discount() > 0) {
          <s class="numeric opacity-60">{{ money(book().price) }}</s>
        }
        @if (layout() === 'list' && book().availability !== 'IN_STOCK') {
          <span class="opacity-80">{{ 'availability.' + book().availability | transloco }}</span>
        }
      </p>
    </ng-template>

    <ng-template #actions>
      @if (book().availability === 'IN_STOCK') {
        <button type="button" class="btn btn-primary btn-sm grow" (click)="addToCart()">
          <soz-icon name="bag" [size]="16" />
          {{ 'book.addToCart' | transloco }}
        </button>
      } @else {
        <a [routerLink]="link()" class="btn btn-outline btn-sm grow border-line">
          {{ 'home.hero.details' | transloco }}
        </a>
      }
      <button
        type="button"
        class="btn-icon flex-shrink-0"
        [attr.aria-pressed]="kept()"
        [attr.aria-label]="(kept() ? 'book.favourite.remove' : 'book.favourite') | transloco"
        [attr.title]="(kept() ? 'book.favourite.remove' : 'book.favourite') | transloco"
        (click)="toggleFavourite()"
      >
        <soz-icon [name]="kept() ? 'heart-filled' : 'heart'" />
      </button>
    </ng-template>
  `,
})
export class BookCardComponent {
  readonly book = input.required<BookCardData>();
  readonly link = input.required<unknown[]>();
  readonly layout = input<'grid' | 'list'>('grid');
  readonly eager = input(false);

  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly cart = inject(CartService);
  private readonly favourites = inject(FavouritesService);
  private readonly session = inject(SessionService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly kept = computed(() => this.favourites.has(this.book().id));

  /** The book keeps its own reading direction, whatever direction the page has. */
  protected readonly direction = computed(() => (this.book().rtl ? 'rtl' : 'ltr'));

  /** What the sale takes off, rounded to a whole percent, the way a shelf label reads. */
  protected readonly discount = computed(() => {
    const book = this.book();
    if (book.salePrice === null || book.salePrice >= book.price || book.price <= 0) {
      return 0;
    }
    return Math.round(((book.price - book.salePrice) / book.price) * 100);
  });

  /**
   * What a card says about a book in one word. A shelf label never carries two: being sold out
   * beats a price cut, and a price cut beats being new.
   */
  protected readonly badge = computed<{ key: string; text: string } | null>(() => {
    const book = this.book();
    if (book.availability !== 'IN_STOCK') {
      return { key: 'soldOut', text: this.transloco.translate('availability.' + book.availability) };
    }
    if (this.discount() > 0) {
      return {
        key: 'discount',
        text: this.transloco.translate('home.hero.discount', { percent: this.discount() }),
      };
    }
    return book.isNew ? { key: 'new', text: this.transloco.translate('books.badge.new') } : null;
  });

  protected addToCart(): void {
    this.cart.add(this.book().id, 1);
    this.toasts.show(this.transloco.translate('book.added', { title: this.book().title }));
  }

  /** Keeping a book needs a reader: without a session there is nowhere to keep it. */
  protected toggleFavourite(): void {
    const book = this.book();
    if (!this.session.signedIn()) {
      void this.router.navigate(['/', this.language.code(), 'account', 'login'], {
        queryParams: { returnTo: this.router.url },
      });
      return;
    }
    const added = this.favourites.toggle(book.id);
    this.toasts.show(
      this.transloco.translate(added ? 'book.favourited' : 'account.favourites.removed', {
        title: book.title,
      }),
    );
  }

  protected money(value: number): string {
    return formatMoney(value, this.language.locale());
  }
}
