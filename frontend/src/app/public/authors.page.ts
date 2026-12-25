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
import { PageHeadComponent } from '../ui/page-head';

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
    ErrorStateComponent, NumberPipe, PageHeadComponent],
  template: `
    <soz-page-head
      [image]="'authors-header'"
      [heading]="'authors.title' | transloco"
      [intro]="'authors.intro' | transloco"
      [eager]="true"
    />

    <div class="shell section-tight">
      <form class="mt-8 d-flex flex-wrap align-items-end gap-4 border-top border-bottom border-line py-6" (ngSubmit)="search()">
        <label class="field-row grow mw-md-md">
          <span class="form-label">{{ 'authors.search' | transloco }}</span>
          <input
            type="search"
            name="q"
            [(ngModel)]="term"
            class="form-control"
          />
        </label>
        <button type="submit" class="btn btn-primary btn-sm flex-shrink-0">
          {{ 'action.search' | transloco }}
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
          <ul class="mt-10 d-grid gap-6 grid-md-2 grid-xl-3">
            @for (author of page.items; track author.slug) {
              <li class="card p-5">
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
              class="mt-12 d-block"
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
