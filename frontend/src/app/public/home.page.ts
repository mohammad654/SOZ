import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PublicApiService } from '../core/api/public-api.service';
import { BookSummary, PostSummary, SiteConfig } from '../core/api/public.models';
import { CartService } from '../core/cart.service';
import { formatDate, formatMoney } from '../core/i18n/format';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { organizationData } from '../core/structured-data';
import { AuthorCardComponent } from '../ui/author-card';
import { BookCardComponent, toCardData } from '../ui/book-card';
import { BookCoverComponent } from '../ui/book-cover';
import { IconComponent, IconName } from '../ui/icon';
import { LogoComponent } from '../ui/logo';
import { NewsletterFormComponent } from '../ui/newsletter-form';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

interface Promise4 {
  readonly key: string;
  readonly icon: IconName;
}

/**
 * The home page (R4.1). It reads from top to bottom like the front of a bookshop: a book in the
 * window, what has just come in, who we are, what the editors picked, what the shop promises,
 * what is on sale, the way in for writers, the writers themselves, the news, the newsletter and
 * the shelves. Nothing on it is invented: every block is hidden when its data is not there.
 */
@Component({
  selector: 'soz-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    NumberPipe,
    LogoComponent,
    IconComponent,
    BookCardComponent,
    BookCoverComponent,
    AuthorCardComponent,
    NewsletterFormComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    <!-- ------------------------------------------------------------ the window -->
    <section
      class="photo-band on-cloth"
      role="group"
      aria-roledescription="carousel"
      [attr.aria-label]="'home.hero.carousel' | transloco"
      (mouseenter)="hold(true)"
      (mouseleave)="hold(false)"
      (focusin)="hold(true)"
      (focusout)="hold(false)"
    >
      <!-- The reading room behind the window. It says nothing the words do not say, so it has
           no alt text, and the cloth colour under it keeps the opening readable without it. -->
      <img
        class="photo photo-slow object-center"
        src="/images/home-hero-1920.webp"
        srcset="/images/home-hero-640.webp 640w, /images/home-hero-1280.webp 1280w, /images/home-hero-1920.webp 1920w"
        sizes="100vw"
        alt=""
        width="1920"
        height="1000"
        fetchpriority="high"
        decoding="async"
      />
      <div class="photo-veil"></div>
      @if (slide(); as book) {
        <div class="photo-words shell section d-grid gap-12 grid-md-even align-items-md-center">
          <div [attr.aria-live]="playing() ? 'off' : 'polite'">
            <p class="eyebrow">{{ 'home.hero.featured' | transloco }}</p>
            <h1
              class="mt-4 font-display fs-4xl lh-sm fs-md-6xl"
              [attr.lang]="book.titleLanguage"
              dir="auto"
            >{{ book.title }}</h1>
            <p class="mt-3 fs-lg opacity-85" dir="auto">{{ names(book) }}</p>
            <p class="measure mt-5 opacity-85">{{ 'home.hero.intro' | transloco }}</p>

            <p class="mt-7 d-flex flex-wrap align-items-baseline gap-3">
              <span class="numeric font-display fs-3xl">
                {{ money(book.salePrice ?? book.price) }}
              </span>
              @if (discount(book) > 0) {
                <s class="numeric fs-lg opacity-70">{{ money(book.price) }}</s>
                <span class="border border-current px-2 py-0.5 fs-xs">
                  {{ 'home.hero.discount' | transloco: { percent: discount(book) } }}
                </span>
              }
            </p>

            <div class="mt-8 d-flex flex-wrap align-items-center gap-3">
              @if (book.availability === 'IN_STOCK') {
                <button type="button" class="btn btn-gold" (click)="buy(book)">
                  <soz-icon name="bag" [size]="18" />
                  {{ 'home.hero.buy' | transloco }}
                </button>
              } @else {
                <span class="btn btn-outline opacity-80">
                  {{ 'availability.' + book.availability | transloco }}
                </span>
              }
              <a [routerLink]="['/', language.code(), 'books', book.slug]" class="btn btn-outline">
                {{ 'home.hero.details' | transloco }}
              </a>
            </div>
          </div>

          <div class="d-flex flex-column align-items-center gap-6">
            <a
              [routerLink]="['/', language.code(), 'books', book.slug]"
              class="d-block w-100 mw-17r"
              tabindex="-1"
              aria-hidden="true"
            >
              <!-- In the window the book stands as a printed object; the flat cover is the
                   fallback, and a typographic cover the one under that (§7). -->
              @if (book.mockupUrl) {
                <img
                  [src]="book.mockupUrl"
                  [alt]="'book.mockupAlt' | transloco: { title: book.title }"
                  width="420"
                  height="420"
                  loading="eager"
                  fetchpriority="high"
                  decoding="async"
                  class="d-block w-100 object-fit-contain"
                />
              } @else {
                <soz-book-cover
                  [title]="book.title"
                  [author]="names(book)"
                  [imageUrl]="book.coverUrl"
                  [altText]="book.coverAlt"
                  [language]="book.titleLanguage"
                  [eager]="true"
                />
              }
            </a>

            @if (slides().length > 1) {
              <div class="d-flex align-items-center gap-2">
                <button type="button" class="btn-icon border-current-40 bg-transparent" (click)="step(-1)">
                  <soz-icon name="arrow-left" />
                  <span class="visually-hidden">{{ 'action.previous' | transloco }}</span>
                </button>

                <ul class="d-flex align-items-center gap-1.5">
                  @for (other of slides(); track other.slug; let index = $index) {
                    <li>
                      <button
                        type="button"
                        class="dot"
                        [class.dot-on]="index === position()"
                        [attr.aria-current]="index === position() ? 'true' : null"
                        (click)="show(index)"
                      >
                        <span class="visually-hidden">
                          {{ 'home.hero.slide' | transloco: { index: index + 1 | num, total: slides().length | num } }}
                        </span>
                      </button>
                    </li>
                  }
                </ul>

                <button type="button" class="btn-icon border-current-40 bg-transparent" (click)="step(1)">
                  <soz-icon name="arrow-right" />
                  <span class="visually-hidden">{{ 'action.next' | transloco }}</span>
                </button>

                <button
                  type="button"
                  class="btn-icon ms-2 border-current-40 bg-transparent"
                  [attr.aria-pressed]="!playing()"
                  (click)="playing.set(!playing())"
                >
                  <soz-icon [name]="playing() ? 'pause' : 'play'" />
                  <span class="visually-hidden">
                    {{ (playing() ? 'home.hero.pause' : 'home.hero.play') | transloco }}
                  </span>
                </button>
              </div>
            }
          </div>
        </div>
      } @else {
        <!-- No book to show: the house itself carries the opening; the photograph only lies
             behind it. -->
        <div class="photo-words shell section d-grid gap-10 grid-md-11-10 align-items-md-center py-md-28">
          <div class="enter">
            <soz-logo [height]="110" [withSubtitle]="true" [label]="'home.hero.logoLabel' | transloco" />
            <p class="mt-8 font-display fs-3xl lh-sm fs-md-5xl">
              {{ 'home.hero.slogan' | transloco }}
            </p>
            <p class="measure mt-5 fs-lg opacity-90">{{ 'home.hero.intro' | transloco }}</p>
            <div class="mt-9 d-flex flex-wrap gap-3">
              <a [routerLink]="['/', language.code(), 'books']" class="btn btn-gold">
                {{ 'home.hero.discover' | transloco }}
              </a>
              <a [routerLink]="['/', language.code(), 'publish']" class="btn btn-outline">
                {{ 'home.hero.publish' | transloco }}
              </a>
            </div>
          </div>

          <figure class="d-none d-md-block">
            <blockquote class="font-display fs-2xl lh-base">
              {{ 'home.hero.quote' | transloco }}
            </blockquote>
            <figcaption class="mt-4 fs-sm opacity-80">{{ 'home.hero.quoteBy' | transloco }}</figcaption>
          </figure>
        </div>
      }
    </section>

    @if (content.loading()) {
      <div class="shell section"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (content.error()) {
      <div class="shell section">
        <soz-error-state
          [title]="'state.error.title' | transloco"
          [description]="'state.error.description' | transloco"
          [retryLabel]="'action.retry' | transloco"
          (retry)="content.reload()"
        />
      </div>
    } @else if (content.data(); as home) {
      <!-- ---------------------------------------------------------- just published -->
      @if (home.newest.length > 0) {
        <section class="shell section">
          <div class="section-head">
            <h2>{{ 'home.newest' | transloco }}</h2>
            <a [routerLink]="['/', language.code(), 'books']" class="link gap-1.5 fs-sm">
              {{ 'home.allBooks' | transloco }}
              <soz-icon name="arrow-right" [size]="16" />
            </a>
          </div>
          <ul class="grid-books mt-8">
            @for (book of home.newest.slice(0, 6); track book.slug; let index = $index) {
              <li><soz-book-card [book]="card(book)" [link]="bookLink(book)" [eager]="index < 2" /></li>
            }
          </ul>
        </section>
      }

      <!-- ---------------------------------------------------------- the house -->
      <section class="panel">
        <div class="shell section d-grid align-items-center gap-12 grid-md-2">
          <div class="photo-band on-cloth d-flex aspect-4x3 flex-column align-items-center justify-content-center gap-6 p-8">
            <img
              class="photo object-center"
              src="/images/home-about-1280.webp"
              srcset="/images/home-about-640.webp 640w, /images/home-about-1280.webp 1280w"
              sizes="(min-width: 768px) 40vw, 100vw"
              alt=""
              width="1280"
              height="960"
              loading="lazy"
              decoding="async"
            />
            <div class="photo-veil"></div>
            <soz-logo
              class="photo-words"
              [height]="96"
              [withSubtitle]="true"
              [label]="'home.hero.logoLabel' | transloco"
            />
            <p class="photo-words text-center font-display fs-xl lh-sm">
              {{ 'home.hero.slogan' | transloco }}
            </p>
          </div>
          <div>
            <p class="eyebrow">{{ 'nav.about' | transloco }}</p>
            <h2 class="mt-3">{{ 'home.about.title' | transloco }}</h2>
            <p class="measure mt-4 opacity-85">{{ 'home.about.text' | transloco }}</p>
            <a [routerLink]="['/', language.code(), 'about']" class="btn btn-primary mt-7">
              {{ 'home.about.cta' | transloco }}
              <soz-icon name="arrow-right" [size]="16" />
            </a>
          </div>
        </div>
      </section>

      <!-- ---------------------------------------------------------- chosen by the editors -->
      @if (home.featured.length > 0) {
        <section class="shell section">
          <div class="section-head">
            <div>
              <h2>{{ 'home.featured' | transloco }}</h2>
              <p class="measure mt-2 fs-sm opacity-80">{{ 'home.featured.intro' | transloco }}</p>
            </div>
            <a [routerLink]="['/', language.code(), 'books']" class="link gap-1.5 fs-sm">
              {{ 'home.allBooks' | transloco }}
              <soz-icon name="arrow-right" [size]="16" />
            </a>
          </div>
          <ul
            #featuredRail
            class="rail mt-8"
            [attr.aria-label]="'home.featured' | transloco"
            (pointerenter)="railHold(true)"
            (pointerleave)="railHold(false)"
            (focusin)="railHold(true)"
            (focusout)="railHold(false)"
          >
            @for (book of home.featured; track book.slug) {
              <li><soz-book-card [book]="card(book)" [link]="bookLink(book)" /></li>
            }
          </ul>
        </section>
      }

      <!-- ---------------------------------------------------------- what the shop promises -->
      <section class="rule-b border-top border-line">
        <ul class="shell d-grid py-2 grid-sm-2 grid-lg-4">
          @for (promise of promises; track promise.key) {
            <li class="d-flex align-items-start gap-4 py-6 px-lg-5">
              <span class="mt-0.5 text-cloth-text" aria-hidden="true">
                <soz-icon [name]="promise.icon" [size]="24" />
              </span>
              <span>
                <span class="d-block fw-semibold">{{ 'home.promise.' + promise.key | transloco }}</span>
                <span class="mt-1 d-block fs-sm opacity-80">
                  {{ promiseText(promise.key) }}
                </span>
              </span>
            </li>
          }
        </ul>
      </section>

      <!-- ---------------------------------------------------------- on sale -->
      @if (onSale().length > 0) {
        <section class="shell section">
          <div class="section-head">
            <div>
              <h2>{{ 'home.sale' | transloco }}</h2>
              <p class="measure mt-2 fs-sm opacity-80">{{ 'home.sale.intro' | transloco }}</p>
            </div>
          </div>
          <ul class="grid-books mt-8">
            @for (book of onSale(); track book.slug) {
              <li><soz-book-card [book]="card(book)" [link]="bookLink(book)" /></li>
            }
          </ul>
        </section>
      }

      <!-- ---------------------------------------------------------- for writers -->
      <section class="photo-band on-cloth">
        <img
          class="photo object-center"
          src="/images/home-writers-1920.webp"
          srcset="/images/home-writers-640.webp 640w, /images/home-writers-1280.webp 1280w, /images/home-writers-1920.webp 1920w"
          sizes="100vw"
          alt=""
          width="1920"
          height="720"
          loading="lazy"
          decoding="async"
        />
        <div class="photo-veil"></div>
        <div class="photo-words shell section d-grid align-items-center gap-10 grid-md-1-auto">
          <div>
            <p class="eyebrow">{{ 'nav.publish' | transloco }}</p>
            <h2 class="mt-3">{{ 'home.writers.title' | transloco }}</h2>
            <p class="measure mt-4 fs-lg opacity-90">{{ 'home.writers.text' | transloco }}</p>
            <ol class="mt-7 d-flex flex-wrap column-gap-6 row-gap-2 fs-sm opacity-85">
              @for (step of steps; track step; let index = $index) {
                <li class="d-flex align-items-baseline gap-2">
                  <span class="numeric opacity-70">{{ index + 1 }}</span>
                  <span>{{ 'step.' + step | transloco }}</span>
                </li>
              }
            </ol>
          </div>
          <a [routerLink]="['/', language.code(), 'publish']" fragment="manuscript" class="btn btn-gold">
            <soz-icon name="feather" [size]="18" />
            {{ 'home.writers.cta' | transloco }}
          </a>
        </div>
      </section>

      <!-- ---------------------------------------------------------- the writers -->
      @if (home.authors.length > 0) {
        <section class="shell section">
          <div class="section-head">
            <h2>{{ 'home.authors' | transloco }}</h2>
            <a [routerLink]="['/', language.code(), 'authors']" class="link fs-sm">
              {{ 'home.allAuthors' | transloco }}
            </a>
          </div>
          <ul class="mt-8 d-grid gap-8 grid-md-2 grid-xl-3">
            @for (author of home.authors; track author.slug) {
              <li class="card p-5">
                <soz-author-card
                  [author]="author"
                  [link]="['/', language.code(), 'authors', author.slug]"
                  [booksLabel]="'authors.books' | transloco: { count: author.bookCount | num }"
                />
              </li>
            }
          </ul>
        </section>
      }

      <!-- ---------------------------------------------------------- news and what is coming -->
      @if (posts().length > 0) {
        <section class="shell section">
          <div class="section-head">
            <h2>{{ 'home.news' | transloco }}</h2>
            <a [routerLink]="['/', language.code(), 'news']" class="link gap-1.5 fs-sm">
              {{ 'home.allNews' | transloco }}
              <soz-icon name="arrow-right" [size]="16" />
            </a>
          </div>
          <ul class="mt-8 d-grid gap-8 grid-md-3">
            @for (post of posts(); track post.slug) {
              <li class="card d-flex flex-column">
                @if (post.imageUrl) {
                  <img
                    [src]="post.imageUrl"
                    alt=""
                    width="400"
                    height="225"
                    loading="lazy"
                    decoding="async"
                    class="aspect-16x9 w-100 object-fit-cover"
                  />
                } @else {
                  <p class="on-cloth d-flex aspect-16x9 align-items-center justify-content-center fs-sm">
                    {{ 'news.type.' + post.type | transloco }}
                  </p>
                }
                <div class="d-flex grow flex-column gap-2 p-5">
                  <p class="fs-sm opacity-70">
                    {{ date(post.eventAt ?? post.publishedAt) }}
                    @if (post.place) {
                      · {{ post.place }}
                    }
                    @if (post.upcoming) {
                      · <span class="fw-medium">{{ 'news.upcoming' | transloco }}</span>
                    }
                  </p>
                  <h3 class="fs-xl" [attr.lang]="post.titleLanguage" dir="auto">
                    <a
                      [routerLink]="['/', language.code(), 'news', post.slug]"
                      class="title-link"
                    >{{ post.title }}</a>
                  </h3>
                  <p class="text-clamp-3 fs-sm opacity-85" dir="auto">{{ post.intro }}</p>
                </div>
              </li>
            }
          </ul>
        </section>
      }

      <!-- ---------------------------------------------------------- the newsletter -->
      <section class="panel">
        <div class="shell section d-grid gap-8 grid-md-2 align-items-md-center">
          <div>
            <h2>{{ 'footer.newsletter' | transloco }}</h2>
            <p class="measure mt-3 opacity-85">{{ 'footer.newsletter.intro' | transloco }}</p>
          </div>
          <soz-newsletter-form />
        </div>
      </section>

      <!-- ---------------------------------------------------------- the four languages -->
      <section class="shell section">
        <div class="section-head">
          <div>
            <h2>{{ 'home.languages' | transloco }}</h2>
            <p class="measure mt-2 fs-sm opacity-80">{{ 'home.languages.intro' | transloco }}</p>
          </div>
        </div>
        <ul class="mt-8 d-grid gap-4 grid-sm-2 grid-lg-4">
          @for (code of bookLanguages; track code) {
            <li>
              <a
                [routerLink]="['/', language.code(), 'books']"
                [queryParams]="{ language: code }"
                class="card no-grow d-flex flex-row align-items-center justify-content-between gap-3 p-5"
              >
                <span class="font-display fs-2xl">
                  {{ 'home.languages.shelf' | transloco: { language: ('language.' + code | transloco) } }}
                </span>
                <soz-icon class="flex-shrink-0 text-cloth-text" name="arrow-right" [size]="20" />
              </a>
            </li>
          }
        </ul>
      </section>

      <!-- ---------------------------------------------------------- the shelves -->
      @if (genres.data(); as list) {
        @if (list.length > 0) {
          <section class="shell section">
            <div class="section-head">
              <div>
                <h2>{{ 'home.genres' | transloco }}</h2>
                <p class="measure mt-2 fs-sm opacity-80">{{ 'home.genres.intro' | transloco }}</p>
              </div>
            </div>
            <ul class="mt-8 d-flex flex-wrap gap-3">
              @for (genre of list; track genre.slug) {
                <li>
                  <a
                    [routerLink]="['/', language.code(), 'books']"
                    [queryParams]="{ genre: genre.slug }"
                    class="chip"
                  >{{ genre.name }}</a>
                </li>
              }
            </ul>
          </section>
        }
      }
    }
  `,
  styles: [
    `
      .dot {
        display: grid;
        place-items: center;
        inline-size: 2.75rem;
        block-size: 2.75rem;
        border: 0;
        background: transparent;
        cursor: pointer;
      }

      .dot::before {
        content: "";
        inline-size: 0.6rem;
        block-size: 0.6rem;
        border: 1px solid currentColor;
        border-radius: 50%;
        transition: background-color 200ms ease;
      }

      .dot-on::before {
        background: currentColor;
      }
    `,
  ],
})
export class HomePageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly content = load(() => this.api.home());
  protected readonly genres = load(() => this.api.genres());

  protected readonly card = toCardData;

  /** The four languages Soz publishes in (D-01). */
  protected readonly bookLanguages = LANGUAGES.map((option) => option.code);

  /** What the shop promises. Every line is a fact the site can stand behind. */
  protected readonly promises: readonly Promise4[] = [
    { key: 'delivery', icon: 'truck' },
    { key: 'payment', icon: 'shield' },
    { key: 'quality', icon: 'award' },
    { key: 'returns', icon: 'return' },
  ];

  protected readonly steps = ['intake', 'editing', 'design', 'isbn', 'printing', 'promotion', 'events'];

  protected readonly locale = computed(() => this.language.locale());

  /* -- the window ------------------------------------------------------ */

  protected readonly position = signal(0);
  protected readonly playing = signal(false);
  private readonly held = signal(false);

  /** The shelf of chosen books walks on by itself; a hand or a tab stop on it holds it still. */
  private readonly featuredRail = viewChild<ElementRef<HTMLUListElement>>('featuredRail');
  private readonly railHeld = signal(false);

  /** At most three books in the window; more than that nobody waits for. */
  protected readonly slides = computed(() => (this.content.data()?.featured ?? []).slice(0, 3));

  protected readonly slide = computed(() => {
    const books = this.slides();
    return books.length > 0 ? (books[this.position() % books.length] ?? null) : null;
  });

  /* -- derived lists --------------------------------------------------- */

  /** The books that cost less today than their own price; the catalogue picks them (R4.1). */
  protected readonly onSale = computed<readonly BookSummary[]>(() => this.content.data()?.sale ?? []);

  /** What is still to come first, then the news; three items, never more. */
  protected readonly posts = computed<readonly PostSummary[]>(() => {
    const home = this.content.data();
    return home ? [...home.events, ...home.news].slice(0, 3) : [];
  });

  private readonly config = signal<SiteConfig | null>(null);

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
      next: (config) => {
        this.config.set(config);
        seo.setStructuredData(
          organizationData(
            seo.url(this.language.code(), ''),
            seo.assetUrl(`/og-${this.language.code()}.png`),
            config.contact,
          ),
        );
      },
      error: () => undefined,
    });

    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) {
        return;
      }
      // The window turns by itself only for someone who has not asked for less movement.
      const calm = view.matchMedia('(prefers-reduced-motion: reduce)');
      this.playing.set(!calm.matches);
      const timer = view.setInterval(() => {
        if (this.playing() && !this.held() && this.slides().length > 1) {
          this.step(1);
        }
      }, 6000);
      this.destroyRef.onDestroy(() => view.clearInterval(timer));

      // The shelf moves one book at a time, slowly enough to read a cover before the next.
      const rolling = !calm.matches;
      const walk = view.setInterval(() => {
        if (rolling && !this.railHeld() && !this.document.hidden) {
          this.rollFeatured();
        }
      }, 3500);
      this.destroyRef.onDestroy(() => view.clearInterval(walk));
    });
  }

  /** A hand or a tab stop on the shelf holds it where it is. */
  protected railHold(value: boolean): void {
    this.railHeld.set(value);
  }

  /**
   * One book further along the shelf, and back to the first once the last has been shown. The
   * step is measured from the card itself, so it is right at every width and in both directions.
   */
  private rollFeatured(): void {
    const rail = this.featuredRail()?.nativeElement;
    const first = rail?.firstElementChild;
    if (!rail || !(first instanceof HTMLElement)) {
      return;
    }
    const style = getComputedStyle(rail);
    const gap = Number.parseFloat(style.columnGap) || 0;
    const step = first.getBoundingClientRect().width + gap;
    const travelled = Math.abs(rail.scrollLeft);
    const left = travelled >= rail.scrollWidth - rail.clientWidth - 2 ? -travelled : step;
    rail.scrollBy({ left: style.direction === 'rtl' ? -left : left, behavior: 'smooth' });
  }

  /** A pointer or a tab stop on the window holds it still, so nothing moves under the hand. */
  protected hold(value: boolean): void {
    this.held.set(value);
  }

  protected step(by: number): void {
    const total = this.slides().length;
    if (total > 0) {
      this.position.set((this.position() + by + total) % total);
    }
  }

  protected show(index: number): void {
    this.position.set(index);
    this.playing.set(false);
  }

  /* -- small helpers ---------------------------------------------------- */

  protected bookLink(book: BookSummary): unknown[] {
    return ['/', this.language.code(), 'books', book.slug];
  }

  protected names(book: BookSummary): string {
    return book.authors.map((author) => author.name).join(', ');
  }

  protected money(value: number): string {
    return formatMoney(value, this.locale());
  }

  protected discount(book: BookSummary): number {
    if (book.salePrice === null || book.salePrice >= book.price || book.price <= 0) {
      return 0;
    }
    return Math.round(((book.price - book.salePrice) / book.price) * 100);
  }

  /**
   * The delivery line names the real threshold for free shipping when the settings carry one,
   * and otherwise says nothing about a figure at all.
   */
  protected promiseText(key: string): string {
    const free = this.config()?.freeShippingFrom ?? null;
    if (key === 'delivery' && free !== null) {
      return this.transloco.translate('home.promise.deliveryFree', { amount: this.money(free) });
    }
    return this.transloco.translate('home.promise.' + key + '.text');
  }

  protected buy(book: BookSummary): void {
    this.cart.add(book.id);
    void this.router.navigate(['/', this.language.code(), 'cart']);
  }

  protected date(value: string | null): string {
    return formatDate(value, this.locale());
  }
}
