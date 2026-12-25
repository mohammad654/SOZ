import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PublicApiService } from '../core/api/public-api.service';
import { BookSummary } from '../core/api/public.models';
import { CartService } from '../core/cart.service';
import { formatDate, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { organizationData } from '../core/structured-data';
import { BookCardComponent } from '../ui/book-card';
import { BookCoverComponent } from '../ui/book-cover';
import { AuthorCardComponent } from '../ui/author-card';
import { LogoComponent } from '../ui/logo';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * The home page (R4.1). The opening is the house itself: the wordmark stamped in gold on the
 * cloth of the active language, with the slogan. No stock photograph stands in for a book.
 */
@Component({
  selector: 'soz-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    LogoComponent,
    BookCardComponent,
    BookCoverComponent,
    AuthorCardComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    <section class="on-cloth">
      @if (lead(); as book) {
        <!-- One book carries the opening: its own cover, never a stock photograph. -->
        <div class="shell grid gap-12 py-16 md:grid-cols-[1.05fr_1fr] md:items-center md:py-24">
          <div class="enter">
            <p class="text-xs uppercase tracking-[0.3em] opacity-80">
              {{ 'home.hero.featured' | transloco }}
            </p>
            <h1
              class="mt-4 font-[family-name:var(--font-display)] text-4xl leading-tight md:text-6xl"
              [attr.lang]="book.titleLanguage"
              dir="auto"
            >{{ book.title }}</h1>
            <p class="mt-3 text-lg opacity-85" dir="auto">{{ names(book) }}</p>
            <p class="mt-5 measure opacity-85">{{ 'home.hero.intro' | transloco }}</p>

            <p class="mt-7 flex flex-wrap items-baseline gap-3">
              @if (book.salePrice !== null) {
                <span class="font-[family-name:var(--font-display)] text-3xl">
                  {{ money(book.salePrice) }}
                </span>
                <s class="text-lg opacity-70">{{ money(book.price) }}</s>
                <span class="border border-current px-2 py-0.5 text-xs">
                  {{ 'home.hero.discount' | transloco: { percent: discount(book) } }}
                </span>
              } @else {
                <span class="font-[family-name:var(--font-display)] text-3xl">
                  {{ money(book.price) }}
                </span>
              }
            </p>

            <div class="mt-8 flex flex-wrap items-center gap-4">
              @if (book.availability === 'IN_STOCK') {
                <button
                  type="button"
                  class="inline-flex min-h-[48px] items-center bg-gold px-6 py-3 font-semibold text-cloth"
                  (click)="buy(book)"
                >{{ 'home.hero.buy' | transloco }}</button>
              } @else {
                <span class="inline-flex min-h-[48px] items-center border-2 border-current/40 px-6 py-3 opacity-80">
                  {{ 'availability.' + book.availability | transloco }}
                </span>
              }
              <a
                [routerLink]="['/', language.code(), 'books', book.slug]"
                class="inline-flex min-h-[48px] items-center border-2 border-current px-6 py-3"
              >{{ 'home.hero.details' | transloco }}</a>
            </div>
          </div>

          <div>
            <a
              [routerLink]="['/', language.code(), 'books', book.slug]"
              class="mx-auto block w-full max-w-[18rem]"
              tabindex="-1"
              aria-hidden="true"
            >
              <soz-book-cover
                [title]="book.title"
                [author]="names(book)"
                [imageUrl]="book.coverUrl"
                [language]="book.titleLanguage"
                [eager]="true"
              />
            </a>

            @if (alsoRead().length > 0) {
              <ul class="mt-6 grid gap-3 sm:grid-cols-2">
                @for (other of alsoRead(); track other.slug) {
                  <li>
                    <a
                      [routerLink]="['/', language.code(), 'books', other.slug]"
                      class="flex items-center gap-3 bg-paper p-3 text-ink"
                    >
                      <span class="w-10 shrink-0">
                        <soz-book-cover
                          [title]="other.title"
                          [author]="names(other)"
                          [imageUrl]="other.coverUrl"
                          [language]="other.titleLanguage"
                          [width]="80"
                          [height]="120"
                        />
                      </span>
                      <span class="min-w-0">
                        <span class="block truncate text-sm font-semibold" dir="auto">{{ other.title }}</span>
                        <span class="block truncate text-xs opacity-70" dir="auto">{{ names(other) }}</span>
                        <span class="block text-sm">{{ money(other.salePrice ?? other.price) }}</span>
                      </span>
                    </a>
                  </li>
                }
              </ul>
            }
          </div>
        </div>
      } @else {
        <div class="shell grid gap-10 py-20 md:grid-cols-[1.1fr_1fr] md:items-center md:py-28">
          <div class="enter">
            <soz-logo [height]="110" [withSubtitle]="true" [label]="'home.hero.logoLabel' | transloco" />
            <p class="mt-8 font-[family-name:var(--font-display)] text-3xl leading-tight md:text-5xl">
              {{ 'home.hero.slogan' | transloco }}
            </p>
            <p class="mt-5 measure text-lg opacity-90">{{ 'home.hero.intro' | transloco }}</p>
            <div class="mt-9 flex flex-wrap gap-4">
              <a
                [routerLink]="['/', language.code(), 'books']"
                class="inline-flex min-h-[48px] items-center border-2 border-current px-6 py-3"
              >{{ 'home.hero.discover' | transloco }}</a>
              <a
                [routerLink]="['/', language.code(), 'publish']"
                class="inline-flex min-h-[48px] items-center px-6 py-3 underline underline-offset-8"
              >{{ 'home.hero.publish' | transloco }}</a>
            </div>
          </div>

          <figure class="hidden md:block">
            <blockquote class="font-[family-name:var(--font-display)] text-2xl leading-relaxed">
              {{ 'home.hero.quote' | transloco }}
            </blockquote>
            <figcaption class="mt-4 text-sm opacity-80">{{ 'home.hero.quoteBy' | transloco }}</figcaption>
          </figure>
        </div>
      }
    </section>

    @if (content.loading()) {
      <div class="shell"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (content.error()) {
      <div class="shell">
        <soz-error-state
          [title]="'state.error.title' | transloco"
          [description]="'state.error.description' | transloco"
          [retryLabel]="'action.retry' | transloco"
          (retry)="content.reload()"
        />
      </div>
    } @else if (content.data(); as home) {
      @if (home.featured.length > 0) {
        <section class="shell py-16">
          <div class="rule flex flex-wrap items-end justify-between gap-4 pt-4">
            <h2>{{ 'home.featured' | transloco }}</h2>
            <a [routerLink]="['/', language.code(), 'books']" class="underline">
              {{ 'home.allBooks' | transloco }}
            </a>
          </div>
          <ul class="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            @for (book of home.featured; track book.slug; let index = $index) {
              <li>
                <soz-book-card
                  [book]="card(book)"
                  [link]="['/', language.code(), 'books', book.slug]"
                  [availabilityLabel]="availability(book.availability)"
                  [eager]="index < 2"
                />
              </li>
            }
          </ul>
        </section>
      }

      @if (home.newest.length > 0) {
        <section class="shell py-10">
          <div class="rule flex flex-wrap items-end justify-between gap-4 pt-4">
            <h2>{{ 'home.newest' | transloco }}</h2>
          </div>
          <ul class="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-6">
            @for (book of home.newest; track book.slug) {
              <li>
                <soz-book-card
                  [book]="card(book)"
                  [link]="['/', language.code(), 'books', book.slug]"
                  [availabilityLabel]="availability(book.availability)"
                />
              </li>
            }
          </ul>
        </section>
      }

      <section class="bg-paper-warm">
        <div class="shell grid gap-10 py-16 md:grid-cols-2">
          <div>
            <h2>{{ 'home.services' | transloco }}</h2>
            <p class="mt-3 measure opacity-85">{{ 'home.services.intro' | transloco }}</p>
            <ul class="mt-6 flex flex-col">
              @for (service of services; track service) {
                <li class="border-b border-line py-3">{{ 'service.' + service | transloco }}</li>
              }
            </ul>
            <a
              [routerLink]="['/', language.code(), 'publish']"
              class="mt-6 inline-flex min-h-[48px] items-center bg-cloth px-6 py-3 text-gold"
            >{{ 'home.services.cta' | transloco }}</a>
          </div>
          <div>
            <h2>{{ 'home.path' | transloco }}</h2>
            <p class="mt-3 measure opacity-85">{{ 'home.path.intro' | transloco }}</p>
            <ol class="mt-6 flex flex-col">
              @for (step of steps; track step; let index = $index) {
                <li class="flex gap-4 border-b border-line py-3">
                  <span class="numeric w-6 shrink-0 opacity-60">{{ index + 1 }}</span>
                  <span>{{ 'step.' + step | transloco }}</span>
                </li>
              }
            </ol>
          </div>
        </div>
      </section>

      @if (home.authors.length > 0) {
        <section class="shell py-16">
          <div class="rule flex flex-wrap items-end justify-between gap-4 pt-4">
            <h2>{{ 'home.authors' | transloco }}</h2>
            <a [routerLink]="['/', language.code(), 'authors']" class="underline">
              {{ 'home.allAuthors' | transloco }}
            </a>
          </div>
          <ul class="mt-8 grid gap-8 md:grid-cols-2">
            @for (author of home.authors; track author.slug) {
              <li>
                <soz-author-card
                  [author]="author"
                  [link]="['/', language.code(), 'authors', author.slug]"
                  [booksLabel]="''"
                />
              </li>
            }
          </ul>
        </section>
      }

      @if (home.events.length > 0 || home.news.length > 0) {
        <section class="shell pb-20">
          <div class="rule flex flex-wrap items-end justify-between gap-4 pt-4">
            <h2>{{ 'home.news' | transloco }}</h2>
            <a [routerLink]="['/', language.code(), 'news']" class="underline">
              {{ 'home.allNews' | transloco }}
            </a>
          </div>
          <ul class="mt-8 grid gap-8 md:grid-cols-3">
            @for (post of [...home.events, ...home.news].slice(0, 3); track post.slug) {
              <li class="flex flex-col gap-2">
                <p class="text-sm opacity-70">
                  {{ post.eventAt ? date(post.eventAt) : date(post.publishedAt) }}
                  @if (post.place) {
                    · {{ post.place }}
                  }
                </p>
                <h3 [attr.lang]="post.titleLanguage" dir="auto">
                  <a [routerLink]="['/', language.code(), 'news', post.slug]" class="underline-offset-4 hover:underline">
                    {{ post.title }}
                  </a>
                </h3>
                <p class="opacity-85" dir="auto">{{ post.intro }}</p>
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
})
export class HomePageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);

  protected readonly content = load(() => this.api.home());

  /** The book the opening is built around, and the two that sit beside it. */
  protected readonly lead = computed(() => this.content.data()?.featured[0] ?? null);
  protected readonly alsoRead = computed(() => (this.content.data()?.featured ?? []).slice(1, 3));

  protected readonly services = [
    'translation-books',
    'translation-documents',
    'editing',
    'design',
    'printing',
    'isbn',
    'promotion',
  ];

  protected readonly steps = [
    'intake',
    'editing',
    'design',
    'isbn',
    'printing',
    'promotion',
    'events',
  ];

  protected readonly locale = computed(() => this.language.locale());

  constructor() {
    const seo = inject(SeoService);
    seo.set(
      {
        title: this.transloco.translate('home.seo.title'),
        description: this.transloco.translate('home.seo.description'),
        path: '',
      },
      this.language.code(),
    );
    // Who the publisher is, from the settings the site already shows in its footer. A page is
    // never held up by this: without the settings it simply carries no publisher card.
    this.api.config().subscribe({
      next: (config) =>
        seo.setStructuredData(
          organizationData(
            seo.url(this.language.code(), ''),
            seo.assetUrl(`/og-${this.language.code()}.png`),
            config.contact,
          ),
        ),
      error: () => undefined,
    });
  }

  protected card(book: {
    slug: string;
    title: string;
    titleLanguage: string;
    authors: readonly { name: string }[];
    coverUrl: string | null;
    price: number;
    salePrice: number | null;
    availability: string;
  }) {
    return {
      slug: book.slug,
      title: book.title,
      titleLanguage: book.titleLanguage,
      authors: book.authors.map((author) => author.name).join(', '),
      coverUrl: book.coverUrl,
      price: formatMoney(book.salePrice ?? book.price, this.locale()),
      availability: book.availability as 'IN_STOCK' | 'SOLD_OUT' | 'COMING_SOON',
    };
  }

  protected names(book: BookSummary): string {
    return book.authors.map((author) => author.name).join(', ');
  }

  protected money(value: number): string {
    return formatMoney(value, this.locale());
  }

  /** What the sale takes off, rounded to a whole percent, the way a shelf label reads. */
  protected discount(book: BookSummary): number {
    if (book.salePrice === null || book.price <= 0) {
      return 0;
    }
    return Math.round(((book.price - book.salePrice) / book.price) * 100);
  }

  protected buy(book: BookSummary): void {
    this.cart.add(book.id);
    void this.router.navigate(['/', this.language.code(), 'cart']);
  }

  protected availability(value: string): string {
    return value === 'IN_STOCK' ? '' : this.transloco.translate('availability.' + value);
  }

  protected date(value: string | null): string {
    return formatDate(value, this.locale());
  }
}
