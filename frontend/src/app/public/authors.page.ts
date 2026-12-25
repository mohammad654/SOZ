import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { PublicApiService } from '../core/api/public-api.service';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { AuthorCardComponent } from '../ui/author-card';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** The writers of the house (R4.4), with their own search and a shareable page number. */
@Component({
  selector: 'soz-authors-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule,
    TranslocoPipe,
    AuthorCardComponent,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <div class="shell py-12">
      <h1>{{ 'authors.title' | transloco }}</h1>
      <p class="mt-3 measure opacity-80">{{ 'authors.intro' | transloco }}</p>

      <form class="mt-8 flex flex-wrap items-end gap-4 border-y border-line py-6" (ngSubmit)="search()">
        <label class="flex grow flex-col gap-1.5 md:max-w-md">
          <span class="text-sm font-medium">{{ 'authors.search' | transloco }}</span>
          <input
            type="search"
            name="q"
            [(ngModel)]="term"
            class="min-h-[44px] w-full border border-line px-3 py-2"
          />
        </label>
        <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2.5 text-gold">
          {{ 'books.filter.apply' | transloco }}
        </button>
      </form>

      @if (result.loading()) {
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
            [title]="'authors.empty.title' | transloco"
            [description]="'authors.empty.description' | transloco"
          />
        } @else {
          <ul class="mt-8 grid gap-8 md:grid-cols-2">
            @for (author of page.items; track author.slug) {
              <li>
                <soz-author-card
                  [author]="author"
                  [link]="['/', language.code(), 'authors', author.slug]"
                  [booksLabel]="'authors.books' | transloco: { count: author.bookCount | num }"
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
              (goTo)="goTo($event)"
            />
          }
        }
      }
    </div>
  `,
})
export class AuthorsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected term = this.route.snapshot.queryParamMap.get('q') ?? '';

  protected readonly result = load(() =>
    this.route.queryParamMap.pipe(
      switchMap((params) =>
        this.api.authors(Number(params.get('page') ?? 0) || 0, params.get('q') ?? undefined),
      ),
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('authors.seo.title'),
        description: this.transloco.translate('authors.seo.description'),
        path: '/authors',
      },
      this.language.code(),
    );
  }

  protected search(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: this.term.trim() || null, page: null },
      queryParamsHandling: 'merge',
    });
  }

  protected goTo(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: page || null },
      queryParamsHandling: 'merge',
    });
  }
}
