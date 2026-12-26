import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { PublicApiService } from '../core/api/public-api.service';
import { formatDate, formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import { IconComponent } from '../ui/icon';
import { PageHeadComponent } from '../ui/page-head';

/**
 * News and events (R4.7). What is still to come stands first; a presentation nobody can attend
 * any more drops to the archive by date, not by hand.
 */
@Component({
  selector: 'soz-news-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NumberPipe,
    IconComponent,
    PageHeadComponent,
  ],
  template: `
    <soz-page-head
      [image]="'news-header'"
      [heading]="'news.title' | transloco"
      [intro]="'news.intro' | transloco"
      [eager]="true"
    />

    <div class="shell section-tight">
      <nav class="mt-8 d-flex flex-wrap gap-2 border-top border-bottom border-line py-5" [attr.aria-label]="'news.filter' | transloco">
        @for (type of types; track type) {
          <a
            [routerLink]="[]"
            [queryParams]="{ type: type === 'all' ? null : type, page: null }"
            queryParamsHandling="merge"
            class="chip"
            [class.chip-on]="active() === type"
            [attr.aria-current]="active() === type ? 'page' : null"
          >{{ 'news.type.' + type | transloco }}</a>
        }
      </nav>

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
            [title]="'news.empty.title' | transloco"
            [description]="'news.empty.description' | transloco"
          />
        } @else {
          <ul class="mt-10 d-grid gap-8 grid-md-2 grid-xl-3">
            @for (post of page.items; track post.slug; let index = $index) {
              <li class="card d-flex flex-column">
                @if (post.imageUrl) {
                  <img
                    [src]="post.imageUrl"
                    alt=""
                    width="400"
                    height="225"
                    [attr.loading]="index < 3 ? 'eager' : 'lazy'"
                    decoding="async"
                    class="aspect-16x9 w-100 object-fit-cover"
                  />
                } @else {
                  <p class="on-cloth d-flex aspect-16x9 align-items-center justify-content-center fs-sm">
                    {{ 'news.type.' + post.type | transloco }}
                  </p>
                }
                <div class="d-flex grow flex-column p-5">
                  <p class="d-flex flex-wrap align-items-center column-gap-3 row-gap-1 fs-sm opacity-70">
                    @if (post.eventAt) {
                      <span class="d-inline-flex align-items-center gap-1.5">
                        <soz-icon name="clock" [size]="16" />
                        {{ dateTime(post.eventAt) }}
                      </span>
                      @if (post.place) {
                        <span class="d-inline-flex align-items-center gap-1.5" dir="auto">
                          <soz-icon name="pin" [size]="16" />
                          {{ post.place }}
                        </span>
                      }
                      @if (post.upcoming) {
                        <span class="badge">{{ 'news.upcoming' | transloco }}</span>
                      }
                    } @else {
                      <span class="d-inline-flex align-items-center gap-1.5">
                        <soz-icon name="calendar" [size]="16" />
                        {{ date(post.publishedAt) }}
                      </span>
                    }
                  </p>
                  <h2 class="mt-1 fs-xl" [attr.lang]="post.titleLanguage" dir="auto">
                    <a
                      [routerLink]="['/', language.code(), 'news', post.slug]"
                      class="title-link"
                    >{{ post.title }}</a>
                  </h2>
                  <p class="mt-2 text-clamp-4 fs-sm opacity-85" dir="auto">{{ post.intro }}</p>
                </div>
              </li>
            }
          </ul>

          @if (page.totalPages > 1) {
            <soz-pager
              class="mt-10 d-block"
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
export class NewsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly types = ['all', 'NEWS', 'PRESENTATION', 'SIGNING', 'CULTURE', 'FAIR', 'INTERVIEW'];

  protected readonly result = load(() =>
    this.route.queryParamMap.pipe(
      switchMap((params) =>
        this.api.posts(Number(params.get('page') ?? 0) || 0, params.get('type') ?? undefined),
      ),
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('news.seo.title'),
        description: this.transloco.translate('news.seo.description'),
        path: '/news',
      },
      this.language.code(),
    );
  }

  protected active(): string {
    return this.route.snapshot.queryParamMap.get('type') ?? 'all';
  }

  protected goTo(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: page || null },
      queryParamsHandling: 'merge',
    });
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
