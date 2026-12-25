import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { map, switchMap, tap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { BookFilters } from '../core/api/public.models';
import { PublicApiService } from '../core/api/public-api.service';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { BookCardComponent, toCardData } from '../ui/book-card';
import { IconComponent } from '../ui/icon';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import { PageHeadComponent } from '../ui/page-head';

/** A way of sorting, with the exact value the catalogue endpoint accepts. */
interface SortOption {
  readonly key: string;
  readonly value: string;
}

/**
 * The catalogue (R4.2). The filters stand beside the list on a wide screen and slide in as a
 * panel on a telephone, but they are one and the same form: written once, shown twice. Every
 * filter lives in the address, so a filtered list can be shared, bookmarked and rendered on the
 * server exactly as the visitor sees it.
 */
@Component({
  selector: 'soz-books-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    FormsModule,
    TranslocoPipe,
    NumberPipe,
    IconComponent,
    BookCardComponent,
    PageHeadComponent,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <soz-page-head
      [image]="'books-header'"
      [heading]="'books.title' | transloco"
      [intro]="'books.intro' | transloco"
      [eager]="true"
    />

    <div class="shell section-tight">
      <div class="d-grid gap-10 grid-lg-side-16r gap-lg-12">
        <aside class="d-none d-lg-block">
          <h2 class="eyebrow">{{ 'books.filters' | transloco }}</h2>
          <div class="mt-4">
            <ng-container *ngTemplateOutlet="filters"></ng-container>
          </div>
        </aside>

        <div class="min-w-0">
          <!-- What the list is, how it is sorted and how it is shown. -->
          <div class="d-flex flex-wrap align-items-center gap-3 border-bottom border-line pb-4">
            <p class="me-auto fs-sm opacity-70" aria-live="polite">
              @if (result.data(); as page) {
                {{ 'state.results' | transloco: { count: page.total | num } }}
              }
            </p>

            <button type="button" class="btn btn-outline btn-sm border-line d-lg-none" (click)="openDrawer()">
              <soz-icon name="filter" [size]="16" />
              {{ 'books.filters' | transloco }}
            </button>

            <label class="d-flex align-items-center gap-2">
              <span class="form-label d-flex align-items-center gap-1.5 text-nowrap">
                <soz-icon name="sort" [size]="16" />
                {{ 'books.filter.sort' | transloco }}
              </span>
              <select
                name="sort"
                class="form-select min-w-11r"
                [ngModel]="chosen().sort ?? sortOptions[0].value"
                (ngModelChange)="apply({ sort: $event, page: 0 })"
              >
                @for (option of sortOptions; track option.value) {
                  <option [value]="option.value">{{ 'books.sort.' + option.key | transloco }}</option>
                }
              </select>
            </label>

            <div class="d-flex align-items-center gap-1" role="group" [attr.aria-label]="'books.view' | transloco">
              <button
                type="button"
                class="btn-icon"
                [attr.aria-pressed]="view() === 'grid'"
                (click)="view.set('grid')"
              >
                <soz-icon name="grid" />
                <span class="visually-hidden">{{ 'books.view.grid' | transloco }}</span>
              </button>
              <button
                type="button"
                class="btn-icon"
                [attr.aria-pressed]="view() === 'list'"
                (click)="view.set('list')"
              >
                <soz-icon name="list" />
                <span class="visually-hidden">{{ 'books.view.list' | transloco }}</span>
              </button>
            </div>
          </div>

          @if (result.loading() || busy()) {
            <soz-loading [label]="'state.loading' | transloco" />
          } @else if (result.error()) {
            <soz-error-state
              [title]="'state.error.title' | transloco"
              [description]="'state.error.description' | transloco"
              [retryLabel]="'action.retry' | transloco"
              (retry)="result.reload()"
            />
          } @else if (result.data(); as page) {
            @if (page.items.length === 0) {
              <soz-empty-state
                [title]="'books.empty.title' | transloco"
                [description]="'books.empty.description' | transloco"
              >
                @if (hasFilters()) {
                  <button type="button" class="btn btn-primary" (click)="clear()">
                    {{ 'books.filter.clear' | transloco }}
                  </button>
                }
              </soz-empty-state>
            } @else {
              <ul [class]="view() === 'list' ? 'mt-8 d-flex flex-column gap-4' : 'grid-books mt-8'">
                @for (book of page.items; track book.slug; let index = $index) {
                  <li>
                    <soz-book-card
                      [book]="card(book)"
                      [link]="['/', language.code(), 'books', book.slug]"
                      [layout]="view()"
                      [eager]="index < 5"
                    />
                  </li>
                }
              </ul>

              <soz-pager
                class="d-block"
                [page]="page.page"
                [totalPages]="page.totalPages"
                [label]="'state.pager' | transloco"
                [previousLabel]="'action.previous' | transloco"
                [nextLabel]="'action.next' | transloco"
                [positionLabel]="
                  'state.pagePosition' | transloco: { page: page.page + 1 | num, total: page.totalPages | num }
                "
                (goTo)="apply({ page: $event })"
              />
            }
          }
        </div>
      </div>
    </div>

    @if (drawer()) {
      <div class="drawer-scrim d-lg-none" (click)="drawer.set(false)" aria-hidden="true"></div>
      <div
        class="drawer d-lg-none"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="'books.filters' | transloco"
        (keydown.escape)="drawer.set(false)"
      >
        <div class="d-flex align-items-center justify-content-between gap-4 border-bottom border-line px-5 py-3">
          <h2 class="fs-xl">{{ 'books.filters' | transloco }}</h2>
          <button type="button" id="soz-filters-close" class="btn-icon border-0" (click)="drawer.set(false)">
            <soz-icon name="close" />
            <span class="visually-hidden">{{ 'action.close' | transloco }}</span>
          </button>
        </div>
        <div class="p-5">
          <ng-container *ngTemplateOutlet="filters"></ng-container>
        </div>
      </div>
    }

    <!-- One form, used beside the list and inside the panel. -->
    <ng-template #filters>
      <form class="d-flex flex-column gap-5" (ngSubmit)="search()">
        <label class="field-row">
          <span class="form-label">{{ 'books.filter.search' | transloco }}</span>
          <input
            type="search"
            name="q"
            [(ngModel)]="term"
            [attr.placeholder]="'books.filter.searchHint' | transloco"
            class="form-control"
          />
        </label>

        <label class="field-row">
          <span class="form-label">{{ 'books.filter.language' | transloco }}</span>
          <select
            name="language"
            class="form-select"
            [ngModel]="chosen().language ?? ''"
            (ngModelChange)="apply({ language: $event || undefined, page: 0 })"
          >
            <option value="">{{ 'books.filter.allLanguages' | transloco }}</option>
            @for (option of bookLanguages; track option) {
              <option [value]="option">{{ 'language.' + option | transloco }}</option>
            }
            <option value="other">{{ 'language.other' | transloco }}</option>
          </select>
        </label>

        <div class="field-row">
          <span class="form-label">{{ 'books.filter.genre' | transloco }}</span>
          <ul class="d-flex flex-wrap gap-2">
            <li>
              <button
                type="button"
                class="chip"
                [class.chip-on]="!chosen().genre"
                (click)="apply({ genre: undefined, page: 0 })"
              >{{ 'books.filter.allGenres' | transloco }}</button>
            </li>
            @for (genre of genres.data() ?? []; track genre.slug) {
              <li>
                <button
                  type="button"
                  class="chip"
                  [class.chip-on]="chosen().genre === genre.slug"
                  (click)="apply({ genre: genre.slug, page: 0 })"
                >{{ genre.name }}</button>
              </li>
            }
          </ul>
        </div>

        <label class="field-row">
          <span class="form-label">{{ 'books.filter.binding' | transloco }}</span>
          <select
            name="binding"
            class="form-select"
            [ngModel]="chosen().binding ?? ''"
            (ngModelChange)="apply({ binding: $event || undefined, page: 0 })"
          >
            <option value="">{{ 'books.filter.allBindings' | transloco }}</option>
            @for (option of bindings; track option) {
              <option [value]="option">{{ 'binding.' + option | transloco }}</option>
            }
          </select>
        </label>

        <!-- The price a visitor pays today, sale included. Both ends are optional. -->
        <fieldset class="field-row">
          <legend class="form-label">{{ 'books.filter.price' | transloco }}</legend>
          <div class="d-flex align-items-center gap-2">
            <label class="grow">
              <span class="visually-hidden">{{ 'books.filter.priceFrom' | transloco }}</span>
              <input
                type="number"
                name="minPrice"
                min="0"
                step="1"
                inputmode="numeric"
                dir="ltr"
                [attr.placeholder]="'books.filter.priceFrom' | transloco"
                class="form-control numeric w-100"
                [(ngModel)]="from"
              />
            </label>
            <span aria-hidden="true">–</span>
            <label class="grow">
              <span class="visually-hidden">{{ 'books.filter.priceTo' | transloco }}</span>
              <input
                type="number"
                name="maxPrice"
                min="0"
                step="1"
                inputmode="numeric"
                dir="ltr"
                [attr.placeholder]="'books.filter.priceTo' | transloco"
                class="form-control numeric w-100"
                [(ngModel)]="to"
              />
            </label>
          </div>
        </fieldset>

        <label class="d-flex align-items-start gap-2">
          <input
            type="checkbox"
            name="orderable"
            class="mt-1 size-4"
            [ngModel]="chosen().orderable ?? false"
            (ngModelChange)="apply({ orderable: $event || undefined, page: 0 })"
          />
          <span>{{ 'books.filter.orderable' | transloco }}</span>
        </label>

        <div class="d-flex flex-wrap align-items-center gap-3 border-top border-line pt-5">
          <button type="submit" class="btn btn-primary grow">{{ 'books.filter.apply' | transloco }}</button>
          @if (hasFilters()) {
            <button type="button" class="btn btn-quiet" (click)="clear()">
              {{ 'books.filter.clear' | transloco }}
            </button>
          }
        </div>
      </form>
    </ng-template>
  `,
})
export class BooksPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly bookLanguages = LANGUAGES.map((language) => language.code);
  protected readonly bindings = ['PAPERBACK', 'HARDCOVER'];

  /**
   * The value beside each name is what the endpoint takes: a column from its own list and a
   * direction. "Newest first" without a direction would read the oldest book first (§14).
   */
  protected readonly sortOptions: readonly SortOption[] = [
    { key: 'newest', value: 'newest,desc' },
    { key: 'oldest', value: 'newest,asc' },
    { key: 'title', value: 'title,asc' },
    { key: 'price-asc', value: 'price,asc' },
    { key: 'price-desc', value: 'price,desc' },
  ];

  protected readonly busy = signal(false);
  protected readonly drawer = signal(false);
  protected readonly view = signal<'grid' | 'list'>('grid');
  protected term = '';
  /** The two ends of the price filter are applied with the form, not at every keystroke. */
  protected from: number | string = '';
  protected to: number | string = '';

  protected readonly card = toCardData;

  protected readonly chosen = toSignal(
    this.route.queryParamMap.pipe(map((params) => this.read(params))),
    { initialValue: this.read(this.route.snapshot.queryParamMap) },
  );

  protected readonly genres = load(() => this.api.genres());

  protected readonly result = load(() =>
    this.route.queryParamMap.pipe(
      tap((params) => {
        this.term = params.get('q') ?? '';
        this.from = params.get('minPrice') ?? '';
        this.to = params.get('maxPrice') ?? '';
        this.busy.set(true);
      }),
      switchMap((params) => this.api.books(this.read(params))),
      tap(() => this.busy.set(false)),
    ),
  );

  protected readonly hasFilters = computed(() => {
    const filters = this.chosen();
    return Boolean(
      filters.q ||
        filters.language ||
        filters.genre ||
        filters.author ||
        filters.binding ||
        filters.minPrice !== undefined ||
        filters.maxPrice !== undefined ||
        filters.orderable,
    );
  });

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('books.seo.title'),
        description: this.transloco.translate('books.seo.description'),
        path: '/books',
      },
      this.language.code(),
    );
  }

  /** The panel takes the focus with it, and gives it back to nothing when it closes. */
  protected openDrawer(): void {
    this.drawer.set(true);
    this.document.defaultView?.setTimeout(
      () => this.document.getElementById('soz-filters-close')?.focus(),
      0,
    );
  }

  protected search(): void {
    this.drawer.set(false);
    this.apply({
      q: this.term.trim() || undefined,
      minPrice: this.price(this.from),
      maxPrice: this.price(this.to),
      page: 0,
    });
  }

  protected clear(): void {
    this.drawer.set(false);
    this.from = '';
    this.to = '';
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  protected apply(change: Partial<BookFilters>): void {
    const queryParams: Record<string, string | number | boolean | null> = {};
    for (const [key, value] of Object.entries(change)) {
      queryParams[key] = value === undefined || value === '' || value === false ? null : value;
    }
    if (!('page' in change)) {
      queryParams['page'] = null;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  /** A price from the address or from a box: a number that is not one is simply no filter. */
  protected price(value: string | number | null): number | undefined {
    if (value === null || value === '') {
      return undefined;
    }
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
  }

  private read(params: ParamMap): BookFilters {
    const page = Number(params.get('page') ?? 0);
    return {
      q: params.get('q') ?? undefined,
      language: params.get('language') ?? undefined,
      genre: params.get('genre') ?? undefined,
      author: params.get('author') ?? undefined,
      binding: params.get('binding') ?? undefined,
      minPrice: this.price(params.get('minPrice')),
      maxPrice: this.price(params.get('maxPrice')),
      sort: params.get('sort') ?? undefined,
      orderable: params.get('orderable') === 'true' || undefined,
      page: Number.isFinite(page) && page > 0 ? page : 0,
    };
  }
}
