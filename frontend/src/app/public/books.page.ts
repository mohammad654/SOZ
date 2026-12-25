import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { map, switchMap, tap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { BookFilters, BookSummary } from '../core/api/public.models';
import { PublicApiService } from '../core/api/public-api.service';
import { LANGUAGES } from '../core/i18n/languages';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { BookCardComponent } from '../ui/book-card';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/**
 * The catalogue (R4.2). Every filter lives in the address, so a filtered list can be shared,
 * bookmarked and rendered on the server exactly as the visitor sees it.
 */
@Component({
  selector: 'soz-books-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule,
    TranslocoPipe,
    BookCardComponent,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <div class="shell py-12">
      <h1>{{ 'books.title' | transloco }}</h1>
      <p class="mt-3 measure opacity-80">{{ 'books.intro' | transloco }}</p>

      <form class="mt-8 grid gap-4 border-y border-line py-6 md:grid-cols-4" (ngSubmit)="search()">
        <label class="flex flex-col gap-1.5 md:col-span-2">
          <span class="text-sm font-medium">{{ 'books.filter.search' | transloco }}</span>
          <input
            type="search"
            name="q"
            [(ngModel)]="term"
            [attr.placeholder]="'books.filter.searchHint' | transloco"
            class="min-h-[44px] w-full border border-line px-3 py-2"
          />
        </label>

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'books.filter.language' | transloco }}</span>
          <select
            name="language"
            class="min-h-[44px] w-full border border-line px-3 py-2"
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

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'books.filter.genre' | transloco }}</span>
          <select
            name="genre"
            class="min-h-[44px] w-full border border-line px-3 py-2"
            [ngModel]="chosen().genre ?? ''"
            (ngModelChange)="apply({ genre: $event || undefined, page: 0 })"
          >
            <option value="">{{ 'books.filter.allGenres' | transloco }}</option>
            @for (genre of genres.data() ?? []; track genre.slug) {
              <option [value]="genre.slug">{{ genre.name }}</option>
            }
          </select>
        </label>

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'books.filter.sort' | transloco }}</span>
          <select
            name="sort"
            class="min-h-[44px] w-full border border-line px-3 py-2"
            [ngModel]="chosen().sort ?? 'newest'"
            (ngModelChange)="apply({ sort: $event, page: 0 })"
          >
            @for (option of sortOptions; track option) {
              <option [value]="option">{{ 'books.sort.' + option | transloco }}</option>
            }
          </select>
        </label>

        <label class="flex items-end gap-2 md:col-span-2">
          <input
            type="checkbox"
            name="orderable"
            class="size-5"
            [ngModel]="chosen().orderable ?? false"
            (ngModelChange)="apply({ orderable: $event || undefined, page: 0 })"
          />
          <span>{{ 'books.filter.orderable' | transloco }}</span>
        </label>

        <div class="flex items-end gap-4 md:col-span-2 md:justify-end">
          <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2.5 text-gold">
            {{ 'books.filter.apply' | transloco }}
          </button>
          @if (hasFilters()) {
            <button type="button" class="min-h-[44px] underline" (click)="clear()">
              {{ 'books.filter.clear' | transloco }}
            </button>
          }
        </div>
      </form>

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
          />
        } @else {
          <p class="mt-6 text-sm opacity-70" aria-live="polite">
            {{ 'state.results' | transloco: { count: page.total | num } }}
          </p>
          <ul class="mt-6 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            @for (book of page.items; track book.slug; let index = $index) {
              <li>
                <soz-book-card
                  [book]="card(book)"
                  [link]="['/', language.code(), 'books', book.slug]"
                  [availabilityLabel]="availability(book.availability)"
                  [eager]="index < 4"
                />
              </li>
            }
          </ul>

          @if (page.totalPages > 1) {
            <soz-pager
              class="mt-12 block"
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
      }
    </div>
  `,
})
export class BooksPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly bookLanguages = LANGUAGES.map((language) => language.code);
  protected readonly sortOptions = ['newest', 'title', 'price-asc', 'price-desc'];
  protected readonly busy = signal(false);
  protected term = '';

  protected readonly chosen = toSignal(
    this.route.queryParamMap.pipe(map((params) => this.read(params))),
    { initialValue: this.read(this.route.snapshot.queryParamMap) },
  );

  protected readonly genres = load(() => this.api.genres());

  protected readonly result = load(() =>
    this.route.queryParamMap.pipe(
      tap((params) => {
        this.term = params.get('q') ?? '';
        this.busy.set(true);
      }),
      switchMap((params) => this.api.books(this.read(params))),
      tap(() => this.busy.set(false)),
    ),
  );

  protected readonly hasFilters = computed(() => {
    const filters = this.chosen();
    return Boolean(filters.q || filters.language || filters.genre || filters.author || filters.orderable);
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

  protected search(): void {
    this.apply({ q: this.term.trim() || undefined, page: 0 });
  }

  protected clear(): void {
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

  protected availability(value: string): string {
    return value === 'IN_STOCK' ? '' : this.transloco.translate('availability.' + value);
  }

  private read(params: ParamMap): BookFilters {
    const page = Number(params.get('page') ?? 0);
    return {
      q: params.get('q') ?? undefined,
      language: params.get('language') ?? undefined,
      genre: params.get('genre') ?? undefined,
      author: params.get('author') ?? undefined,
      sort: params.get('sort') ?? undefined,
      orderable: params.get('orderable') === 'true' || undefined,
      page: Number.isFinite(page) && page > 0 ? page : 0,
    };
  }
}
