import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { BookDetail } from '../core/api/public.models';
import { PublicApiService } from '../core/api/public-api.service';
import { AccountApiService } from '../core/api/account-api.service';
import { CartService } from '../core/cart.service';
import { formatDate, formatMoney, formatNumber, formatRating, isolateText } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { breadcrumbData } from '../core/structured-data';
import { SessionService } from '../core/session.service';
import { Book3dComponent } from '../ui/book-3d';
import { ToastService } from '../ui/toast.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * One book (R4.3). The cover turns, a few watermarked pages can be read, and the basket holds
 * nothing but the id: the price on this page is the server's answer, never a number the
 * browser worked out.
 */
@Component({
  selector: 'soz-book-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    Book3dComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    @if (result.loading()) {
      <div class="shell py-16"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell py-16">
        <soz-error-state
          [title]="
            problem.status === 404 ? ('books.gone.title' | transloco) : ('state.error.title' | transloco)
          "
          [description]="
            problem.status === 404
              ? ('books.gone.description' | transloco)
              : ('state.error.description' | transloco)
          "
          [retryLabel]="problem.status === 404 ? '' : ('action.retry' | transloco)"
          (retry)="result.reload()"
        />
      </div>
    } @else if (result.data(); as book) {
      <article class="shell grid gap-12 py-12 md:grid-cols-[minmax(0,420px)_1fr] md:gap-16">
        <div>
          <soz-book-3d
            [title]="book.title"
            [author]="authorNames(book)"
            [coverUrl]="book.coverUrl"
            [label]="'book.turn' | transloco"
          />

          @if (book.previewPages.length > 0) {
            <button
              type="button"
              class="mt-6 min-h-[44px] w-full border-2 border-ink px-5 py-2.5"
              (click)="showPreview.set(!showPreview())"
              [attr.aria-expanded]="showPreview()"
              aria-controls="soz-preview"
            >
              {{ (showPreview() ? 'book.preview.hide' : 'book.preview.show') | transloco }}
            </button>
          }
        </div>

        <div>
          <p class="text-sm opacity-70">
            @for (author of book.authors; track author.slug) {
              <a [routerLink]="['/', language.code(), 'authors', author.slug]" class="underline">
                {{ author.name }}
              </a>
              @if (!$last) {
                <span>, </span>
              }
            }
          </p>
          <h1 class="mt-2" [attr.lang]="book.titleLanguage" dir="auto">{{ book.title }}</h1>
          @if (book.subtitle) {
            <p class="mt-2 font-[family-name:var(--font-display)] text-2xl" dir="auto">
              {{ book.subtitle }}
            </p>
          }

          @if (book.rating.count > 0) {
            <p class="mt-4 text-sm">
              {{
                'book.rating'
                  | transloco: { average: rating(book.rating.average), count: number(book.rating.count) }
              }}
            </p>
          }

          @if (book.summaryShort) {
            <p class="mt-6 measure text-lg" dir="auto">{{ book.summaryShort }}</p>
          }

          <div class="rule mt-8 pt-6">
            <p class="figures text-3xl">
              {{ money(book.salePrice ?? book.price) }}
              @if (book.salePrice !== null && book.salePrice < book.price) {
                <span class="ms-3 text-lg line-through opacity-60">{{ money(book.price) }}</span>
              }
            </p>
            <p class="mt-1 text-sm opacity-70">
              {{ 'book.priceNote' | transloco: { vat: vat(book.vatRate) } }}
            </p>
            @if (book.fixedPrice) {
              <p class="mt-1 text-sm opacity-70">{{ 'book.fixedPrice' | transloco }}</p>
            }

            @if (book.orderable && book.availability === 'IN_STOCK') {
              <form class="mt-6 flex flex-wrap items-end gap-4" (ngSubmit)="addToCart(book)">
                <label class="flex flex-col gap-1.5">
                  <span class="text-sm font-medium">{{ 'book.quantity' | transloco }}</span>
                  <input
                    type="number"
                    name="quantity"
                    min="1"
                    max="99"
                    inputmode="numeric"
                    [(ngModel)]="quantity"
                    class="numeric min-h-[44px] w-24 border border-line px-3 py-2"
                  />
                </label>
                <button type="submit" class="min-h-[48px] bg-cloth px-6 py-3 text-gold">
                  {{ 'book.addToCart' | transloco }}
                </button>
              </form>
            } @else {
              <p class="mt-6 border border-ink px-3 py-2">
                {{ 'availability.' + book.availability | transloco }}
              </p>
              <a
                [routerLink]="['/', language.code(), 'contact']"
                [queryParams]="{ subject: book.title }"
                class="mt-4 inline-block underline"
              >{{ 'book.ask' | transloco }}</a>
            }
          </div>

          @if (showPreview() && book.previewPages.length > 0) {
            <section id="soz-preview" class="mt-10">
              <h2>{{ 'book.preview.title' | transloco }}</h2>
              <p class="mt-2 text-sm opacity-70">{{ 'book.preview.note' | transloco }}</p>
              <ul class="mt-4 flex gap-4 overflow-x-auto pb-2">
                @for (page of book.previewPages; track page) {
                  <li class="shrink-0">
                    <img
                      [src]="previewUrl(book.slug, page)"
                      [alt]="'book.preview.page' | transloco: { page: number(page) }"
                      width="420"
                      height="594"
                      loading="lazy"
                      decoding="async"
                      class="h-auto w-[280px] border border-line bg-white"
                    />
                  </li>
                }
              </ul>
            </section>
          }

          @if (book.summaryLong) {
            <section class="mt-10">
              <h2>{{ 'book.about' | transloco }}</h2>
              <div class="mt-3 measure whitespace-pre-line" dir="auto">{{ book.summaryLong }}</div>
            </section>
          }

          <section class="mt-10">
            <h2>{{ 'book.details' | transloco }}</h2>
            <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt class="opacity-70">{{ 'book.language' | transloco }}</dt>
              <dd>{{ 'language.' + book.language | transloco }}</dd>
              @if (book.pages) {
                <dt class="opacity-70">{{ 'book.pages' | transloco }}</dt>
                <dd><span class="figures">{{ number(book.pages) }}</span></dd>
              }
              @if (book.format) {
                <dt class="opacity-70">{{ 'book.format' | transloco }}</dt>
                <!-- 13,5 x 21 cm is read left to right, also on an Arabic page. -->
                <dd><span class="figures">{{ book.format }}</span></dd>
              }
              @if (book.binding) {
                <dt class="opacity-70">{{ 'book.binding' | transloco }}</dt>
                <dd>{{ 'binding.' + book.binding | transloco }}</dd>
              }
              @if (book.isbn) {
                <dt class="opacity-70">{{ 'book.isbn' | transloco }}</dt>
                <dd><span class="figures">{{ book.isbn }}</span></dd>
              }
              @if (book.publishedOn) {
                <dt class="opacity-70">{{ 'book.published' | transloco }}</dt>
                <dd>{{ date(book.publishedOn) }}</dd>
              }
              @if (book.genres.length > 0) {
                <dt class="opacity-70">{{ 'book.genres' | transloco }}</dt>
                <dd>
                  @for (genre of book.genres; track genre.slug) {
                    <a
                      [routerLink]="['/', language.code(), 'books']"
                      [queryParams]="{ genre: genre.slug }"
                      class="underline"
                    >{{ genre.name }}</a>
                    @if (!$last) {
                      <span>, </span>
                    }
                  }
                </dd>
              }
            </dl>
          </section>

          @if (signedIn()) {
            <section class="mt-10 border-t border-line pt-6">
              <div class="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  class="min-h-[44px] border-2 border-ink px-5 py-2.5"
                  (click)="addFavourite(book)"
                >
                  {{ 'book.favourite' | transloco }}
                </button>
                <button
                  type="button"
                  class="min-h-[44px] underline"
                  (click)="writing.set(!writing())"
                  [attr.aria-expanded]="writing()"
                >
                  {{ 'book.writeReview' | transloco }}
                </button>
              </div>

              @if (writing()) {
                <form class="mt-6 flex max-w-xl flex-col gap-4" (ngSubmit)="saveReview(book)">
                  @if (reviewProblem()) {
                    <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
                      {{ reviewProblem() | transloco }}
                    </p>
                  }
                  <label class="flex flex-col gap-1.5">
                    <span class="text-sm font-medium">{{ 'book.yourRating' | transloco }}</span>
                    <select
                      name="rating"
                      class="min-h-[44px] w-32 border border-line px-3 py-2"
                      [(ngModel)]="review.rating"
                    >
                      @for (value of [5, 4, 3, 2, 1]; track value) {
                        <option [value]="value">{{ 'book.reviewStars' | transloco: { rating: number(value) } }}</option>
                      }
                    </select>
                  </label>
                  <label class="flex flex-col gap-1.5">
                    <span class="text-sm font-medium">{{ 'book.reviewTitle' | transloco }}</span>
                    <input
                      name="reviewTitle"
                      maxlength="120"
                      dir="auto"
                      [(ngModel)]="review.title"
                      class="min-h-[44px] w-full border border-line px-3 py-2"
                    />
                  </label>
                  <label class="flex flex-col gap-1.5">
                    <span class="text-sm font-medium">{{ 'book.reviewBody' | transloco }}</span>
                    <textarea
                      name="reviewBody"
                      rows="5"
                      maxlength="4000"
                      dir="auto"
                      [(ngModel)]="review.body"
                      class="w-full border border-line px-3 py-2"
                    ></textarea>
                  </label>
                  <button type="submit" class="min-h-[48px] self-start bg-cloth px-6 py-3 text-gold">
                    {{ 'book.sendReview' | transloco }}
                  </button>
                  <p class="text-sm opacity-70">{{ 'book.reviewWaits' | transloco }}</p>
                </form>
              }
            </section>
          }

          @if (book.reviews.length > 0) {
            <section class="mt-10">
              <h2>{{ 'book.reviews' | transloco }}</h2>
              <ul class="mt-4 flex flex-col gap-6">
                @for (review of book.reviews; track review.id) {
                  <li class="border-t border-line pt-4">
                    <p class="text-sm opacity-70">
                      {{ 'book.reviewBy' | transloco: { reader: isolateText(review.reader), date: date(review.date) } }}
                      · {{ 'book.reviewStars' | transloco: { rating: number(review.rating) } }}
                    </p>
                    @if (review.title) {
                      <h3 class="mt-1 text-lg" dir="auto">{{ review.title }}</h3>
                    }
                    @if (review.body) {
                      <p class="mt-1 measure" dir="auto">{{ review.body }}</p>
                    }
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      </article>
    }
  `,
})
export class BookDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly cart = inject(CartService);
  private readonly toasts = inject(ToastService);
  private readonly seo = inject(SeoService);
  private readonly session = inject(SessionService);
  private readonly account = inject(AccountApiService);

  protected readonly showPreview = signal(false);
  protected readonly writing = signal(false);
  protected readonly reviewProblem = signal<string | null>(null);
  protected quantity = 1;
  protected review = { rating: 5, title: '', body: '' };

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.book(params.get('slug') ?? ''))),
  );

  private readonly book = computed(() => this.result.data());

  constructor() {
    effect(() => {
      const book = this.book();
      if (!book) {
        this.seoForMissingBook();
        return;
      }
      this.seo.set(
        {
          title: book.title + (book.subtitle ? ' — ' + book.subtitle : ''),
          description: book.metaDescription || book.summaryShort,
          path: '/books/' + book.slug,
          image: book.coverUrl,
          type: 'book',
        },
        this.language.code(),
      );
      const trail = breadcrumbData([
        { name: this.transloco.translate('nav.home'), url: this.seo.url(this.language.code(), '') },
        { name: this.transloco.translate('nav.books'), url: this.seo.url(this.language.code(), '/books') },
        { name: book.title, url: this.seo.url(this.language.code(), '/books/' + book.slug) },
      ]);
      this.seo.setStructuredData([{
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: book.title,
        isbn: book.isbn ?? undefined,
        inLanguage: book.language,
        numberOfPages: book.pages ?? undefined,
        author: book.authors.map((author) => ({ '@type': 'Person', name: author.name })),
        publisher: { '@type': 'Organization', name: 'Soz Publishing' },
        offers: {
          '@type': 'Offer',
          price: (book.salePrice ?? book.price).toFixed(2),
          priceCurrency: 'EUR',
          availability:
            book.availability === 'IN_STOCK'
              ? 'https://schema.org/InStock'
              : book.availability === 'SOLD_OUT'
                ? 'https://schema.org/OutOfStock'
                : 'https://schema.org/PreOrder',
        },
        aggregateRating:
          book.rating.count > 0
            ? {
                '@type': 'AggregateRating',
                ratingValue: book.rating.average,
                reviewCount: book.rating.count,
              }
            : undefined,
      }, trail]);
    });
  }

  /** A book that is not there must answer 404, or a search engine keeps offering the address. */
  private seoForMissingBook(): void {
    if (this.result.error()?.status !== 404) {
      return;
    }
    this.seo.setStructuredData(null);
    this.seo.set(
      {
        title: this.transloco.translate('books.gone.title'),
        path: '/books',
        noindex: true,
        status: 404,
      },
      this.language.code(),
    );
  }

  protected readonly signedIn = this.session.signedIn;

  /** Keeping a book in sight. The server checks who is asking; this only sends the id. */
  protected addFavourite(book: BookDetail): void {
    this.account.addFavourite(book.id).subscribe({
      next: () => this.toasts.show(this.transloco.translate('book.favourited', { title: book.title })),
      error: () => this.toasts.show(this.transloco.translate('state.error.title'), 'problem'),
    });
  }

  /** A review is only accepted for a book this reader has paid for; the server decides. */
  protected saveReview(book: BookDetail): void {
    this.reviewProblem.set(null);
    this.account
      .saveReview({
        bookId: book.id,
        rating: Number(this.review.rating),
        title: this.review.title.trim(),
        body: this.review.body.trim(),
      })
      .subscribe({
        next: () => {
          this.writing.set(false);
          this.review = { rating: 5, title: '', body: '' };
          this.toasts.show(this.transloco.translate('book.reviewSent'));
        },
        error: (cause: unknown) => this.reviewProblem.set(ApiError.from(cause).messageKey),
      });
  }

  protected addToCart(book: BookDetail): void {
    const quantity = Math.min(99, Math.max(1, Math.trunc(Number(this.quantity) || 1)));
    this.cart.add(book.id, quantity);
    this.toasts.show(this.transloco.translate('book.added', { title: book.title }));
  }

  protected authorNames(book: BookDetail): string {
    return book.authors.map((author) => author.name).join(', ');
  }

  protected previewUrl(slug: string, page: number): string {
    return `/api/v1/public/books/${encodeURIComponent(slug)}/preview/${page}`;
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected number(value: number): string {
    return formatNumber(value, this.language.locale());
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected rating(value: number): string {
    return formatRating(value, this.language.locale());
  }

  protected isolateText(value: string): string {
    return isolateText(value);
  }

  protected vat(rate: number): string {
    return formatNumber(rate, this.language.locale());
  }
}
