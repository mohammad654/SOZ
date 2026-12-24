import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { PublicApiService } from '../core/api/public-api.service';
import { formatDate, formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/** One news item or event (R4.7), with the book or the writer it belongs to. */
@Component({
  selector: 'soz-news-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    @if (result.loading()) {
      <div class="shell py-16"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell py-16">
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
      <article class="shell max-w-3xl py-12">
        <p class="text-sm opacity-70">
          <a [routerLink]="['/', language.code(), 'news']" class="underline">
            {{ 'news.title' | transloco }}
          </a>
          · {{ 'news.type.' + post.type | transloco }}
        </p>
        <h1 class="mt-3" [attr.lang]="post.titleLanguage" dir="auto">{{ post.title }}</h1>

        @if (post.eventAt) {
          <dl class="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 border-y border-line py-4 text-sm">
            <dt class="opacity-70">{{ 'news.when' | transloco }}</dt>
            <dd>
              {{ dateTime(post.eventAt) }}
              @if (post.eventEndAt) {
                – {{ dateTime(post.eventEndAt) }}
              }
            </dd>
            @if (post.place) {
              <dt class="opacity-70">{{ 'news.where' | transloco }}</dt>
              <dd dir="auto">{{ post.place }}</dd>
            }
          </dl>
        } @else {
          <p class="mt-3 text-sm opacity-70">{{ date(post.publishedAt) }}</p>
        }

        @if (post.imageUrl) {
          <img
            [src]="post.imageUrl"
            alt=""
            width="768"
            height="432"
            class="mt-8 h-auto w-full object-cover"
          />
        }

        <p class="mt-8 measure text-lg" dir="auto">{{ post.intro }}</p>
        <div class="mt-6 measure whitespace-pre-line" dir="auto">{{ post.body }}</div>

        @if (post.book) {
          <aside class="mt-10 border border-line p-5">
            <h2 class="text-lg">{{ 'news.aboutBook' | transloco }}</h2>
            <a
              [routerLink]="['/', language.code(), 'books', post.book.slug]"
              class="mt-2 inline-block underline"
              dir="auto"
            >{{ post.book.title }}</a>
          </aside>
        }
        @if (post.author) {
          <aside class="mt-6 border border-line p-5">
            <h2 class="text-lg">{{ 'news.aboutAuthor' | transloco }}</h2>
            <a
              [routerLink]="['/', language.code(), 'authors', post.author.slug]"
              class="mt-2 inline-block underline"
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
  private readonly seo = inject(SeoService);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.post(params.get('slug') ?? ''))),
  );

  private readonly post = computed(() => this.result.data());

  constructor() {
    effect(() => {
      const post = this.post();
      if (!post) {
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
      this.seo.setStructuredData(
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
      );
    });
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
