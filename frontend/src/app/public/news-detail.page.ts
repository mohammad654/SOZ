import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { PublicApiService } from '../core/api/public-api.service';
import { formatDate, formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { breadcrumbData } from '../core/structured-data';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { IconComponent } from '../ui/icon';

/** One news item or event (R4.7), with the book or the writer it belongs to. */
@Component({
  selector: 'soz-news-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent, IconComponent],
  template: `
    @if (result.loading()) {
      <div class="shell section"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell section">
        <soz-error-state
          [title]="
            problem.status === 404 ? ('news.gone.title' | transloco) : ('state.error.title' | transloco)
          "
          [description]="
            problem.status === 404
              ? ('news.gone.description' | transloco)
              : ('state.error.description' | transloco)
          "
          [retryLabel]="problem.status === 404 ? '' : ('action.retry' | transloco)"
          (retry)="result.reload()"
        />
      </div>
    } @else if (result.data(); as post) {
      <article class="shell section-tight mw-3xl">
        <!-- Thinned word by word, not as a block: opacity carries down the tree and a link
             cannot undo it, which would take its green under the contrast a link owes. -->
        <p class="fs-sm">
          <a [routerLink]="['/', language.code(), 'news']" class="link">
            {{ 'news.title' | transloco }}
          </a>
          <span class="opacity-70">· {{ 'news.type.' + post.type | transloco }}</span>
        </p>
        <h1 class="mt-3" [attr.lang]="post.titleLanguage" dir="auto">{{ post.title }}</h1>

        @if (post.eventAt) {
          <dl class="mt-5 d-grid grid-auto-1fr column-gap-6 row-gap-1 border-top border-bottom border-line py-4 fs-sm">
            <dt class="d-flex align-items-center gap-2 opacity-70">
              <soz-icon name="clock" [size]="16" />
              {{ 'news.when' | transloco }}
            </dt>
            <dd>
              {{ dateTime(post.eventAt) }}
              @if (post.eventEndAt) {
                – {{ dateTime(post.eventEndAt) }}
              }
            </dd>
            @if (post.place) {
              <dt class="d-flex align-items-center gap-2 opacity-70">
                <soz-icon name="pin" [size]="16" />
                {{ 'news.where' | transloco }}
              </dt>
              <dd dir="auto">{{ post.place }}</dd>
            }
          </dl>
        } @else {
          <p class="mt-3 d-flex align-items-center gap-2 fs-sm opacity-70">
            <soz-icon name="calendar" [size]="16" />
            {{ date(post.publishedAt) }}
          </p>
        }

        @if (post.imageUrl) {
          <img
            [src]="post.imageUrl"
            alt=""
            width="768"
            height="432"
            fetchpriority="high"
            decoding="async"
            class="mt-8 h-auto w-100 object-fit-cover"
          />
        }

        <p class="mt-8 measure fs-lg" dir="auto">{{ post.intro }}</p>
        <div class="mt-6 measure text-preline" dir="auto">{{ post.body }}</div>

        @if (post.book) {
          <aside class="card mt-10 p-5">
            <h2 class="fs-lg">{{ 'news.aboutBook' | transloco }}</h2>
            <a
              [routerLink]="['/', language.code(), 'books', post.book.slug]"
              class="link mt-2"
              dir="auto"
            >{{ post.book.title }}</a>
          </aside>
        }
        @if (post.author) {
          <aside class="card mt-6 p-5">
            <h2 class="fs-lg">{{ 'news.aboutAuthor' | transloco }}</h2>
            <a
              [routerLink]="['/', language.code(), 'authors', post.author.slug]"
              class="link mt-2"
              dir="auto"
            >{{ post.author.name }}</a>
          </aside>
        }
      </article>
    }
  `,
})
export class NewsDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);
  private readonly seo = inject(SeoService);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.post(params.get('slug') ?? ''))),
  );

  private readonly post = computed(() => this.result.data());

  constructor() {
    effect(() => {
      const post = this.post();
      if (!post) {
        this.seoForMissingPost();
        return;
      }
      this.seo.set(
        {
          title: post.title,
          description: post.intro,
          path: '/news/' + post.slug,
          image: post.imageUrl,
          type: 'article',
        },
        this.language.code(),
      );
      this.seo.setStructuredData([
        post.eventAt
          ? {
              '@context': 'https://schema.org',
              '@type': 'Event',
              name: post.title,
              description: post.intro,
              startDate: post.eventAt,
              endDate: post.eventEndAt ?? undefined,
              eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
              location: post.place
                ? { '@type': 'Place', name: post.place, address: post.place }
                : undefined,
              organizer: { '@type': 'Organization', name: 'Soz Publishing' },
            }
          : {
              '@context': 'https://schema.org',
              '@type': 'NewsArticle',
              headline: post.title,
              description: post.intro,
              datePublished: post.publishedAt ?? undefined,
              publisher: { '@type': 'Organization', name: 'Soz Publishing' },
            },
        breadcrumbData([
          { name: this.transloco.translate('nav.home'), url: this.seo.url(this.language.code(), '') },
          {
            name: this.transloco.translate('nav.news'),
            url: this.seo.url(this.language.code(), '/news'),
          },
          { name: post.title, url: this.seo.url(this.language.code(), '/news/' + post.slug) },
        ]),
      ]);
    });
  }

  /** A message that is not there must answer 404, so the address stops being offered. */
  private seoForMissingPost(): void {
    if (this.result.error()?.status !== 404) {
      return;
    }
    this.seo.setStructuredData(null);
    this.seo.set(
      {
        title: this.transloco.translate('news.gone.title'),
        path: '/news',
        noindex: true,
        status: 404,
      },
      this.language.code(),
    );
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
