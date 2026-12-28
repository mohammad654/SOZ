import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { AuthorDetail, BookDetail, BookImage, BookSummary } from '../core/api/public.models';
import { PublicApiService } from '../core/api/public-api.service';
import { AccountApiService } from '../core/api/account-api.service';
import { CartService } from '../core/cart.service';
import { FavouritesService } from '../core/favourites.service';
import { formatDate, formatMoney, formatNumber, formatRating, isolateText } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { breadcrumbData } from '../core/structured-data';
import { SessionService } from '../core/session.service';
import { Book3dComponent } from '../ui/book-3d';
import { BookCardComponent, toCardData } from '../ui/book-card';
import { IconComponent } from '../ui/icon';
import { ToastService } from '../ui/toast.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

type Tab = 'about' | 'details' | 'reviews';

/**
 * One book (R4.3). The cover turns, a few watermarked pages can be read, and the basket holds
 * nothing but the id: the price on this page is the server's answer, never a number the browser
 * worked out. What is long — the summary, the facts, what readers wrote — is folded into three
 * tabs, so the price and the basket stay on the first screen.
 */
@Component({
  selector: 'soz-book-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // While the picture fills the screen the whole keyboard belongs to it: Escape closes it and
  // the arrows turn it, wherever the focus happens to be.
  host: { '(document:keydown)': 'keyOnFullScreen($event)' },
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    Book3dComponent,
    BookCardComponent,
    IconComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    @if (result.loading()) {
      <div class="shell section"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell section">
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
      <div class="shell section-tight">
        <nav class="fs-sm" [attr.aria-label]="'book.trail' | transloco">
          <a [routerLink]="['/', language.code()]" class="menu-link">{{ 'nav.home' | transloco }}</a>
          <span class="opacity-70" aria-hidden="true"> / </span>
          <a [routerLink]="['/', language.code(), 'books']" class="menu-link">
            {{ 'nav.books' | transloco }}
          </a>
        </nav>

        <article class="mt-6 d-grid gap-12 grid-md-side-22r gap-md-16">
          <div>
            @if (current(book); as picture) {
              <!-- The gallery: cover, the printed book, the back. Arrows, a swipe or the arrow
                   keys turn the page; a click opens the picture as large as the screen allows. -->
              <figure
                class="position-relative"
                (touchstart)="touchStart($event)"
                (touchend)="touchEnd($event, book)"
              >
                <button
                  type="button"
                  class="d-block w-100 cursor-zoom-in border border-line bg-paper-warm p-0"
                  [attr.aria-label]="'book.gallery.open' | transloco"
                  (click)="full.set(true)"
                  (keydown)="moveGallery($event, book)"
                >
                  <img
                    [src]="picture.mediumUrl ?? picture.url"
                    [alt]="picture.alt ?? book.coverAlt ?? book.title"
                    width="360"
                    height="540"
                    loading="eager"
                    fetchpriority="high"
                    decoding="async"
                    class="aspect-2x3 w-100 object-fit-contain"
                  />
                </button>

                @if (book.images.length > 1) {
                  <button
                    type="button"
                    class="btn-icon position-absolute top-50 start-2 translate-middle-y bg-paper"
                    [attr.aria-label]="'action.previous' | transloco"
                    (click)="turn(-1, book)"
                  >
                    <soz-icon name="arrow-left" />
                  </button>
                  <button
                    type="button"
                    class="btn-icon position-absolute top-50 end-2 translate-middle-y bg-paper"
                    [attr.aria-label]="'action.next' | transloco"
                    (click)="turn(1, book)"
                  >
                    <soz-icon name="arrow-right" />
                  </button>
                }
                <figcaption class="visually-hidden">{{ 'book.image.' + picture.kind | transloco }}</figcaption>
              </figure>
            } @else {
              <soz-book-3d
                [title]="book.title"
                [author]="authorNames(book)"
                [coverUrl]="book.coverUrl"
                [label]="'book.turn' | transloco"
              />
            }

            @if (book.images.length > 1) {
              <ul class="mt-4 d-flex gap-3" [attr.aria-label]="'book.gallery' | transloco">
                @for (picture of book.images; track picture.url; let index = $index) {
                  <li>
                    <button
                      type="button"
                      class="btn-icon h-auto w-20 border border-line bg-paper-warm p-0"
                      [attr.aria-pressed]="picked() === index"
                      (click)="picked.set(index)"
                    >
                      <img
                        [src]="picture.smallUrl ?? picture.url"
                        alt=""
                        width="80"
                        height="120"
                        loading="lazy"
                        decoding="async"
                        class="aspect-2x3 w-100 object-fit-contain"
                      />
                      <span class="visually-hidden">{{ 'book.image.' + picture.kind | transloco }}</span>
                    </button>
                  </li>
                }
              </ul>
            }

            @if (book.previewPages.length > 0) {
              <button
                type="button"
                class="btn btn-outline mt-6 w-100 border-ink"
                (click)="showPreview.set(!showPreview())"
                [attr.aria-expanded]="showPreview()"
                aria-controls="soz-preview"
              >
                <soz-icon [name]="showPreview() ? 'eye-off' : 'book-open'" [size]="20" />
                {{ (showPreview() ? 'book.preview.hide' : 'book.preview.show') | transloco }}
              </button>
            }
          </div>

          <div class="min-w-0">
            <p class="eyebrow">{{ 'language.' + book.language | transloco }}</p>
            <!-- Not thinned: the names here are links, and opacity carries down the tree,
                 which would take the green under the contrast a link owes (WCAG 1.4.3). -->
            <p class="mt-2 fs-sm" [attr.dir]="direction(book)">
              @for (author of book.authors; track author.slug) {
                <a [routerLink]="['/', language.code(), 'authors', author.slug]" class="link">
                  {{ author.name }}
                </a>
                @if (!$last) {
                  <span>, </span>
                }
              }
            </p>
            <h1 class="mt-2" [attr.lang]="book.titleLanguage" [attr.dir]="direction(book)">
              {{ book.title }}
            </h1>
            @if (book.titleLatin) {
              <p class="mt-1 fs-lg opacity-70" dir="ltr">{{ book.titleLatin }}</p>
            }
            @if (book.subtitle) {
              <p class="mt-2 font-display fs-2xl" dir="auto">
                {{ book.subtitle }}
              </p>
            }

            <div class="mt-4 d-flex flex-wrap align-items-center column-gap-4 row-gap-2 fs-sm">
              @if (book.rating.count > 0) {
                <span>
                  {{
                    'book.rating'
                      | transloco: { average: rating(book.rating.average), count: number(book.rating.count) }
                  }}
                </span>
              } @else if (demoRating(book); as figures) {
                <span>{{ figures }}</span>
              }
              @for (genre of book.genres; track genre.slug) {
                <a
                  [routerLink]="['/', language.code(), 'books']"
                  [queryParams]="{ genre: genre.slug }"
                  class="chip"
                >{{ genre.name }}</a>
              }
            </div>

            @if (book.summaryShort) {
              <p
                class="measure mt-6 fs-lg"
                [attr.lang]="book.titleLanguage"
                [attr.dir]="direction(book)"
              >{{ book.summaryShort }}</p>
            }

            <!-- The price, what is on the shelf, and the basket. -->
            <div class="card mt-8 p-5">
              <p class="figures fs-3xl">
                {{ money(book.salePrice ?? book.price) }}
                @if (discount(book) > 0) {
                  <s class="ms-3 fs-lg opacity-60">{{ money(book.price) }}</s>
                  <span class="badge ms-2 align-middle">
                    {{ 'home.hero.discount' | transloco: { percent: discount(book) } }}
                  </span>
                }
              </p>
              <p class="mt-1 fs-sm opacity-70">
                {{ 'book.priceNote' | transloco: { vat: vat(book.vatRate) } }}
              </p>
              @if (book.fixedPrice) {
                <p class="mt-1 fs-sm opacity-70">{{ 'book.fixedPrice' | transloco }}</p>
              }

              <p class="mt-4">
                <span
                  class="badge gap-1.5 px-2.5 py-1 fs-sm"
                  [class.badge-leaf]="book.availability === 'IN_STOCK'"
                  [class.badge-cloth]="book.availability !== 'IN_STOCK'"
                >
                  <soz-icon
                    [name]="book.availability === 'IN_STOCK' ? 'truck' : 'return'"
                    [size]="16"
                  />
                  {{ 'availability.' + book.availability | transloco }}
                </span>
              </p>

              @if (book.availability === 'IN_STOCK' && book.stock > 0) {
                <p class="mt-2 fs-sm opacity-70">
                  {{ 'book.stockLeft' | transloco: { count: number(book.stock) } }}
                </p>
              }
              @if (book.binding) {
                <p class="mt-2 fs-sm opacity-70">
                  {{ 'book.binding' | transloco }}: {{ 'binding.' + book.binding | transloco }}
                  @if (book.pages) {
                    · <span class="figures">{{ 'book.pagesValue' | transloco: { pages: number(book.pages) } }}</span>
                  }
                </p>
              }
              @if (book.shippingInfo) {
                <p class="mt-2 fs-sm opacity-70">{{ book.shippingInfo }}</p>
              }

              @if (book.orderable && book.availability === 'IN_STOCK') {
                <form class="mt-5 d-flex flex-wrap align-items-end gap-3" (ngSubmit)="addToCart(book)">
                  <label class="field-row">
                    <span class="form-label">{{ 'book.quantity' | transloco }}</span>
                    <input
                      type="number"
                      name="quantity"
                      min="1"
                      max="99"
                      inputmode="numeric"
                      [(ngModel)]="quantity"
                      class="form-control numeric w-24"
                    />
                  </label>
                  <button type="submit" class="btn btn-primary grow flex-sm-grow-0">
                    <soz-icon name="bag" [size]="18" />
                    {{ 'book.addToCart' | transloco }}
                  </button>
                  <button
                    type="button"
                    class="btn-icon"
                    [attr.aria-pressed]="kept(book.id)"
                    [attr.aria-label]="(kept(book.id) ? 'book.favourite.remove' : 'book.favourite') | transloco"
                    (click)="toggleFavourite(book)"
                  >
                    <soz-icon [name]="kept(book.id) ? 'heart-filled' : 'heart'" />
                  </button>
                </form>
              } @else {
                <a
                  [routerLink]="['/', language.code(), 'contact']"
                  [queryParams]="{ subject: book.title }"
                  class="btn btn-outline mt-5 border-ink"
                >{{ 'book.ask' | transloco }}</a>
              }
            </div>

            @if (showPreview() && book.previewPages.length > 0) {
              <section id="soz-preview" class="mt-10">
                <h2>{{ 'book.preview.title' | transloco }}</h2>
                <p class="mt-2 fs-sm opacity-70">{{ 'book.preview.note' | transloco }}</p>
                <ul class="mt-4 d-flex gap-4 overflow-x-auto pb-2">
                  @for (page of book.previewPages; track page) {
                    <li class="flex-shrink-0">
                      <img
                        [src]="previewUrl(book.slug, page)"
                        [alt]="'book.preview.page' | transloco: { page: number(page) }"
                        width="420"
                        height="594"
                        loading="lazy"
                        decoding="async"
                        class="h-auto w-70 border border-line bg-paper"
                      />
                    </li>
                  }
                </ul>
              </section>
            }

            <!-- Three tabs: the book, its facts, and what readers wrote. -->
            <div class="mt-12">
              <div
                class="d-flex flex-wrap column-gap-6 border-bottom border-line"
                role="tablist"
                [attr.aria-label]="'book.tabs' | transloco"
              >
                @for (name of tabs; track name) {
                  <button
                    type="button"
                    role="tab"
                    [id]="'soz-tab-' + name"
                    [attr.aria-selected]="tab() === name"
                    [attr.aria-controls]="'soz-panel-' + name"
                    [attr.tabindex]="tab() === name ? 0 : -1"
                    class="tab"
                    [class.tab-on]="tab() === name"
                    (click)="tab.set(name)"
                    (keydown)="moveTab($event, name)"
                  >{{ 'book.tab.' + name | transloco }}</button>
                }
              </div>

              @switch (tab()) {
                @case ('about') {
                  <section
                    id="soz-panel-about"
                    role="tabpanel"
                    aria-labelledby="soz-tab-about"
                    tabindex="0"
                    class="pt-6"
                  >
                    @if (book.summaryLong) {
                      <div
                        class="prose-soz text-preline"
                        [attr.lang]="book.titleLanguage"
                        [attr.dir]="direction(book)"
                      >{{ book.summaryLong }}</div>
                    } @else {
                      <p class="opacity-70">{{ 'book.noSummary' | transloco }}</p>
                    }
                  </section>
                }
                @case ('details') {
                  <section
                    id="soz-panel-details"
                    role="tabpanel"
                    aria-labelledby="soz-tab-details"
                    tabindex="0"
                    class="pt-6"
                  >
                    <dl class="d-grid grid-auto-1fr column-gap-8 row-gap-3 fs-sm">
                      <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="language" [size]="16" />
                          {{ 'book.language' | transloco }}
                        </dt>
                      <dd>{{ 'language.' + book.language | transloco }}</dd>
                      @if (book.pages) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="pages" [size]="16" />
                          {{ 'book.pages' | transloco }}
                        </dt>
                        <dd><span class="figures">{{ number(book.pages) }}</span></dd>
                      }
                      @if (book.size) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="book" [size]="16" />
                          {{ 'book.format' | transloco }}
                        </dt>
                        <!-- 13,5 x 21 cm is read left to right, also on an Arabic page. -->
                        <dd><span class="figures" dir="ltr">{{ book.size }}</span></dd>
                      }
                      @if (book.weightGrams) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="truck" [size]="16" />
                          {{ 'book.weight' | transloco }}
                        </dt>
                        <dd>
                          <span class="figures" dir="ltr">
                            {{ 'book.weightValue' | transloco: { grams: number(book.weightGrams) } }}
                          </span>
                        </dd>
                      }
                      @if (book.binding) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="package" [size]="16" />
                          {{ 'book.binding' | transloco }}
                        </dt>
                        <dd>{{ 'binding.' + book.binding | transloco }}</dd>
                      }
                      @if (book.isbn) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="hash" [size]="16" />
                          {{ 'book.isbn' | transloco }}
                        </dt>
                        <dd><span class="figures">{{ book.isbn }}</span></dd>
                      }
                      @if (book.sku) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="package" [size]="16" />
                          {{ 'book.sku' | transloco }}
                        </dt>
                        <dd><span class="figures" dir="ltr">{{ book.sku }}</span></dd>
                      }
                      @if (book.publishedOn) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="calendar" [size]="16" />
                          {{ 'book.published' | transloco }}
                        </dt>
                        <dd>{{ date(book.publishedOn) }}</dd>
                      }
                      @if (book.publisher) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="feather" [size]="16" />
                          {{ 'book.publisher' | transloco }}
                        </dt>
                        <dd>{{ book.publisher }}</dd>
                      }
                      @if (book.edition) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="book-open" [size]="16" />
                          {{ 'book.edition' | transloco }}
                        </dt>
                        <dd>{{ book.edition }}</dd>
                      }
                      @if (book.ageGroup) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="users" [size]="16" />
                          {{ 'book.ageGroup' | transloco }}
                        </dt>
                        <dd>{{ book.ageGroup }}</dd>
                      }
                      @if (book.genres.length > 0) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="list" [size]="16" />
                          {{ 'book.genres' | transloco }}
                        </dt>
                        <dd>
                          @for (genre of book.genres; track genre.slug) {
                            <a
                              [routerLink]="['/', language.code(), 'books']"
                              [queryParams]="{ genre: genre.slug }"
                              class="link"
                            >{{ genre.name }}</a>
                            @if (!$last) {
                              <span>, </span>
                            }
                          }
                        </dd>
                      }
                      @if (book.tags.length > 0) {
                        <dt class="d-flex align-items-center gap-2 opacity-70">
                          <soz-icon name="hash" [size]="16" />
                          {{ 'book.tags' | transloco }}
                        </dt>
                        <dd>{{ book.tags.join(', ') }}</dd>
                      }
                    </dl>
                  </section>
                }
                @case ('reviews') {
                  <section
                    id="soz-panel-reviews"
                    role="tabpanel"
                    aria-labelledby="soz-tab-reviews"
                    tabindex="0"
                    class="pt-6"
                  >
                    @if (signedIn()) {
                      <button
                        type="button"
                        class="btn btn-outline btn-sm border-line"
                        (click)="writing.set(!writing())"
                        [attr.aria-expanded]="writing()"
                      >
                        <soz-icon name="edit" [size]="16" />
                        {{ 'book.writeReview' | transloco }}
                      </button>

                      @if (writing()) {
                        <form class="mt-6 d-flex mw-xl flex-column gap-4" (ngSubmit)="saveReview(book)">
                          @if (reviewProblem()) {
                            <p class="border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
                              {{ reviewProblem() | transloco }}
                            </p>
                          }
                          <fieldset class="field-row">
                            <legend class="form-label">{{ 'book.yourRating' | transloco }}</legend>
                            <div class="d-flex align-items-center gap-1 text-cloth-text">
                              @for (value of ratings; track value) {
                                <label class="rating-star">
                                  <input
                                    type="radio"
                                    name="rating"
                                    class="visually-hidden"
                                    [value]="value"
                                    [(ngModel)]="review.rating"
                                  />
                                  <soz-icon
                                    [name]="value <= review.rating ? 'star-filled' : 'star'"
                                    [size]="28"
                                  />
                                  <span class="visually-hidden">
                                    {{ 'book.reviewStars' | transloco: { rating: number(value) } }}
                                  </span>
                                </label>
                              }
                            </div>
                          </fieldset>
                          <label class="field-row">
                            <span class="form-label">{{ 'book.reviewTitle' | transloco }}</span>
                            <input
                              name="reviewTitle"
                              maxlength="120"
                              dir="auto"
                              [(ngModel)]="review.title"
                              class="form-control"
                            />
                          </label>
                          <label class="field-row">
                            <span class="form-label">{{ 'book.reviewBody' | transloco }}</span>
                            <textarea
                              name="reviewBody"
                              rows="5"
                              maxlength="4000"
                              dir="auto"
                              [(ngModel)]="review.body"
                              class="form-control"
                            ></textarea>
                          </label>
                          <button type="submit" class="btn btn-primary align-self-start">
                            {{ 'book.sendReview' | transloco }}
                          </button>
                          <p class="fs-sm opacity-70">{{ 'book.reviewWaits' | transloco }}</p>
                        </form>
                      }
                    }

                    @if (book.reviews.length > 0) {
                      <ul class="mt-6 d-flex flex-column gap-6">
                        @for (item of book.reviews; track item.id) {
                          <li class="border-top border-line pt-4">
                            <p class="fs-sm opacity-70">
                              {{
                                'book.reviewBy'
                                  | transloco: { reader: isolateText(item.reader), date: date(item.date) }
                              }}
                              · {{ 'book.reviewStars' | transloco: { rating: number(item.rating) } }}
                            </p>
                            @if (item.title) {
                              <h3 class="mt-1 fs-lg" dir="auto">{{ item.title }}</h3>
                            }
                            @if (item.body) {
                              <p class="measure mt-1" dir="auto">{{ item.body }}</p>
                            }
                          </li>
                        }
                      </ul>
                    } @else {
                      <p class="mt-6 opacity-70">{{ 'book.noReviews' | transloco }}</p>
                    }
                  </section>
                }
              }
            </div>
          </div>
        </article>

        <!-- Who wrote it. -->
        @if (writer(); as person) {
          <section class="panel mt-20 p-6 p-md-10">
            <div class="d-grid gap-8 grid-md-side-9r align-items-md-start">
              @if (person.photoUrl) {
                <img
                  [src]="person.photoUrl"
                  alt=""
                  width="144"
                  height="144"
                  loading="lazy"
                  decoding="async"
                  class="h-36 w-36 object-fit-cover"
                />
              } @else {
                <p
                  class="on-cloth d-flex h-36 w-36 align-items-center justify-content-center font-display fs-4xl"
                  aria-hidden="true"
                >{{ initials(person.name) }}</p>
              }
              <div>
                <p class="eyebrow">{{ 'book.aboutAuthor' | transloco }}</p>
                <h2 class="mt-2 fs-2xl" dir="auto">{{ person.name }}</h2>
                @if (person.bio) {
                  <p class="measure mt-3 text-clamp-5 opacity-85" [attr.lang]="person.bioLanguage" dir="auto">
                    {{ person.bio }}
                  </p>
                }
                <a
                  [routerLink]="['/', language.code(), 'authors', person.slug]"
                  class="btn btn-outline btn-sm mt-5 border-line"
                >
                  {{ 'book.allByAuthor' | transloco }}
                  <soz-icon name="arrow-right" [size]="16" />
                </a>
              </div>
            </div>
          </section>
        }

        <!-- More by the same writer, then books on the same shelf in the same language. -->
        @if (byAuthor().length > 0) {
          <section class="section">
            <div class="section-head"><h2>{{ 'book.related.byAuthor' | transloco }}</h2></div>
            <ul class="grid-books mt-8">
              @for (other of byAuthor(); track other.slug) {
                <li>
                  <soz-book-card
                    [book]="card(other)"
                    [link]="['/', language.code(), 'books', other.slug]"
                  />
                </li>
              }
            </ul>
          </section>
        }

        @if (similar().length > 0) {
          <section class="section">
            <div class="section-head"><h2>{{ 'book.related.similar' | transloco }}</h2></div>
            <ul class="grid-books mt-8">
              @for (other of similar(); track other.slug) {
                <li>
                  <soz-book-card
                    [book]="card(other)"
                    [link]="['/', language.code(), 'books', other.slug]"
                  />
                </li>
              }
            </ul>
          </section>
        }
      </div>

      <!-- The picture as large as the screen allows. Escape closes it, the arrows turn it. -->
      @if (full() && current(book); as picture) {
        <div
          class="lightbox"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="'book.gallery' | transloco"
        >
          <!-- The dark around the picture is a button of its own, so a click beside the picture
               closes it and the keyboard can do the same thing. -->
          <button
            type="button"
            class="lightbox-backdrop"
            [attr.aria-label]="'action.close' | transloco"
            (click)="full.set(false)"
          ></button>
          <img
            [src]="picture.url"
            [alt]="picture.alt ?? book.coverAlt ?? book.title"
            decoding="async"
            class="lightbox-image"
          />
          @if (book.images.length > 1) {
            <button
              type="button"
              class="btn-icon lightbox-button start-4"
              [attr.aria-label]="'action.previous' | transloco"
              (click)="turn(-1, book)"
            >
              <soz-icon name="arrow-left" />
            </button>
            <button
              type="button"
              class="btn-icon lightbox-button end-4"
              [attr.aria-label]="'action.next' | transloco"
              (click)="turn(1, book)"
            >
              <soz-icon name="arrow-right" />
            </button>
          }
          <button
            type="button"
            class="btn-icon position-absolute top-4 end-4"
            [attr.aria-label]="'action.close' | transloco"
            (click)="full.set(false)"
          >
            <soz-icon name="close" />
          </button>
        </div>
      }
    }
  `,
  styles: [
    `
      /* The rating one gives: five stars that fill up to the one pressed. The choice itself is
         a row of radio buttons, hidden behind the stars, so a keyboard and a screen reader meet
         an ordinary group of choices and the focus ring lands on the star. */
      .rating-star {
        line-height: 0;
        cursor: pointer;
      }

      .rating-star:has(input:focus-visible) {
        outline: 2px solid var(--focus);
        outline-offset: 2px;
      }

      .tab {
        min-block-size: 2.75rem;
        padding-block: 0.5rem;
        border-block-end: 2px solid transparent;
        margin-block-end: -1px;
        font-weight: 500;
        background: transparent;
        cursor: pointer;
      }

      .tab-on {
        border-block-end-color: var(--cloth-text);
        font-weight: 600;
      }

      .lightbox {
        position: fixed;
        inset: 0;
        z-index: 60;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
        background: color-mix(in srgb, var(--ink) 88%, transparent);
      }

      .lightbox-backdrop {
        position: absolute;
        inset: 0;
        border: 0;
        padding: 0;
        background: transparent;
        cursor: zoom-out;
      }

      .lightbox-image {
        /* Above the dark button that fills the rest of the screen. */
        position: relative;
        z-index: 1;
        max-inline-size: 100%;
        max-block-size: 100%;
        object-fit: contain;
        background: var(--paper-warm);
      }

      .lightbox-button {
        position: absolute;
        inset-block-start: 50%;
        transform: translateY(-50%);
        background: var(--paper);
      }
    `,
  ],
})
export class BookDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly cart = inject(CartService);
  private readonly favourites = inject(FavouritesService);
  private readonly toasts = inject(ToastService);
  private readonly seo = inject(SeoService);
  private readonly session = inject(SessionService);
  private readonly account = inject(AccountApiService);

  protected readonly showPreview = signal(false);
  /** Which of the three pictures is open: 0 the cover, 1 the printed book, 2 the back. */
  protected readonly picked = signal(0);
  /** The picture fills the screen. */
  protected readonly full = signal(false);
  private touchFrom = 0;
  protected readonly writing = signal(false);
  protected readonly reviewProblem = signal<string | null>(null);
  protected readonly tab = signal<Tab>('about');
  protected readonly tabs: readonly Tab[] = ['about', 'details', 'reviews'];
  protected quantity = 1;
  protected review = { rating: 5, title: '', body: '' };

  /** The five steps of a rating, from one star to five. */
  protected readonly ratings = [1, 2, 3, 4, 5];

  protected readonly card = toCardData;

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.book(params.get('slug') ?? ''))),
  );

  private readonly book = computed(() => this.result.data());

  /** The two rows under the book, as the catalogue works them out. */
  protected readonly byAuthor = signal<readonly BookSummary[]>([]);
  protected readonly similar = signal<readonly BookSummary[]>([]);

  /** The writer of the book, read in full so the block can carry a portrait and a life. */
  protected readonly writer = signal<AuthorDetail | null>(null);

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

    // Another book opens with its own tab, its own neighbours and its own writer.
    effect(() => {
      const book = this.book();
      untracked(() => {
        this.tab.set('about');
        this.showPreview.set(false);
        this.picked.set(0);
        this.full.set(false);
        this.byAuthor.set([]);
        this.similar.set([]);
        this.writer.set(null);
        if (!book) {
          return;
        }
        this.api.relatedBooks(book.slug).subscribe({
          next: (rows) => {
            this.byAuthor.set(rows.byAuthor);
            this.similar.set(rows.similar);
          },
          error: () => undefined,
        });
        const author = book.authors[0]?.slug;
        if (author) {
          this.api.author(author).subscribe({
            next: (person) => this.writer.set(person),
            error: () => this.writer.set(null),
          });
        }
      });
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

  /** The tabs answer to the arrow keys, the way a row of tabs is expected to. */
  protected moveTab(event: KeyboardEvent, current: Tab): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    const index = (this.tabs.indexOf(current) + step + this.tabs.length) % this.tabs.length;
    const next = this.tabs[index];
    if (next) {
      this.tab.set(next);
      (event.currentTarget as HTMLElement).parentElement
        ?.querySelector<HTMLElement>('#soz-tab-' + next)
        ?.focus();
    }
  }

  protected kept(bookId: string): boolean {
    return this.favourites.has(bookId);
  }

  /** Keeping a book in sight. The server checks who is asking; this only sends the id. */
  protected toggleFavourite(book: BookDetail): void {
    const added = this.favourites.toggle(book.id);
    this.toasts.show(
      this.transloco.translate(added ? 'book.favourited' : 'account.favourites.removed', {
        title: book.title,
      }),
    );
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

  /**
   * The rating the demo catalogue carries. It is not made from reviews and makes none: it is
   * shown only while no reader has written about the book.
   */
  protected demoRating(book: BookDetail): string | null {
    if (book.demoRating === null || !book.demoReviewsCount) {
      return null;
    }
    return this.transloco.translate('book.rating', {
      average: this.rating(book.demoRating),
      count: this.number(book.demoReviewsCount),
    });
  }

  /** The picture that is open, or nothing when the book carries no picture at all. */
  protected current(book: BookDetail): BookImage | null {
    return book.images[this.picked()] ?? book.images[0] ?? null;
  }

  /** One picture on, or one back, round and round. */
  protected turn(by: number, book: BookDetail): void {
    const total = book.images.length;
    if (total > 1) {
      this.picked.set((this.picked() + by + total) % total);
    }
  }

  /** The arrow keys turn the gallery, in the direction the page is read. */
  protected moveGallery(event: KeyboardEvent, book: BookDetail): void {
    const back = event.key === (this.direction(book) === 'rtl' ? 'ArrowRight' : 'ArrowLeft');
    const on = event.key === (this.direction(book) === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    if (!back && !on) {
      return;
    }
    event.preventDefault();
    this.turn(on ? 1 : -1, book);
  }

  /** Only while the picture fills the screen; at any other moment the keys are left alone. */
  protected keyOnFullScreen(event: KeyboardEvent): void {
    const book = this.book();
    if (!this.full() || !book) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      this.full.set(false);
      return;
    }
    this.moveGallery(event, book);
  }

  protected touchStart(event: TouchEvent): void {
    this.touchFrom = event.changedTouches[0]?.clientX ?? 0;
  }

  /** A swipe of more than 40 px turns the gallery; a tap or a scroll does not. */
  protected touchEnd(event: TouchEvent, book: BookDetail): void {
    const moved = (event.changedTouches[0]?.clientX ?? 0) - this.touchFrom;
    if (Math.abs(moved) > 40) {
      this.turn(moved < 0 ? 1 : -1, book);
    }
  }

  /** A book keeps its own reading direction, whatever direction the page has. */
  protected direction(book: BookDetail): 'rtl' | 'ltr' {
    return book.rtl ? 'rtl' : 'ltr';
  }

  protected authorNames(book: BookDetail): string {
    return book.authors.map((author) => author.name).join(', ');
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('');
  }

  protected discount(book: BookDetail): number {
    if (book.salePrice === null || book.salePrice >= book.price || book.price <= 0) {
      return 0;
    }
    return Math.round(((book.price - book.salePrice) / book.price) * 100);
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
