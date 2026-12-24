import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { BookSummary } from '../core/api/public.models';
import { PublicApiService } from '../core/api/public-api.service';
import { formatDate, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { breadcrumbData } from '../core/structured-data';
import { BookCardComponent } from '../ui/book-card';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/** One writer (R4.4): portrait, life, books, and what is coming up. */
@Component({
  selector: 'soz-author-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, BookCardComponent, LoadingComponent, ErrorStateComponent],
  template: `
    @if (result.loading()) {
      <div class="shell py-16"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell py-16">
        <soz-error-state
          [title]="
            problem.status === 404
              ? ('authors.gone.title' | transloco)
              : ('state.error.title' | transloco)
          "
          [description]="
            problem.status === 404
              ? ('authors.gone.description' | transloco)
              : ('state.error.description' | transloco)
          "
          [retryLabel]="problem.status === 404 ? '' : ('action.retry' | transloco)"
          (retry)="result.reload()"
        />
      </div>
    } @else if (result.data(); as author) {
      <article class="shell py-12">
        <header class="grid gap-8 md:grid-cols-[220px_1fr] md:items-start">
          @if (author.photoUrl) {
            <img
              [src]="author.photoUrl"
              [alt]="author.name"
              width="220"
              height="220"
              fetchpriority="high"
              decoding="async"
              class="h-[220px] w-[220px] object-cover"
            />
          } @else {
            <p
              class="on-cloth flex h-[220px] w-[220px] items-center justify-center font-[family-name:var(--font-display)] text-6xl"
              aria-hidden="true"
            >
              {{ initials(author.name) }}
            </p>
          }
          <div>
            <h1 dir="auto">{{ author.name }}</h1>
            <p class="mt-2 text-sm opacity-70">
              @if (author.country) {
                <span>{{ author.country }}</span>
              }
              @if (author.languages.length > 0) {
                <span>
                  @if (author.country) {
                    ·
                  }
                  @for (code of author.languages; track code) {
                    {{ 'language.' + code | transloco }}@if (!$last) {<span>, </span>}
                  }
                </span>
              }
            </p>
            @if (author.bio) {
              <div
                class="mt-5 measure whitespace-pre-line"
                [attr.lang]="author.bioLanguage"
                dir="auto"
              >
                {{ author.bio }}
              </div>
            }
            @if (author.website) {
              <a [href]="author.website" rel="noopener noreferrer" target="_blank" class="mt-4 inline-block underline">
                {{ 'authors.website' | transloco }}
              </a>
            }
          </div>
        </header>

        @if (author.books.length > 0) {
          <section class="mt-14">
            <h2>{{ 'authors.theirBooks' | transloco }}</h2>
            <ul class="mt-6 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
              @for (book of author.books; track book.slug) {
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

        @if (author.events.length > 0 || author.news.length > 0) {
          <section class="mt-14">
            <h2>{{ 'authors.agenda' | transloco }}</h2>
            <ul class="mt-6 flex flex-col">
              @for (post of [...author.events, ...author.news]; track post.slug) {
                <li class="flex flex-wrap gap-x-6 gap-y-1 border-b border-line py-3">
                  <span class="numeric w-36 shrink-0 opacity-70">
                    {{ date(post.eventAt ?? post.publishedAt) }}
                  </span>
                  <a
                    [routerLink]="['/', language.code(), 'news', post.slug]"
                    class="underline-offset-4 hover:underline"
                    dir="auto"
                  >{{ post.title }}</a>
                  @if (post.place) {
                    <span class="opacity-70">{{ post.place }}</span>
                  }
                </li>
              }
            </ul>
          </section>
        }
      </article>
    }
  `,
})
export class AuthorDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.author(params.get('slug') ?? ''))),
  );

  private readonly author = computed(() => this.result.data());

  constructor() {
    effect(() => {
      const author = this.author();
      if (!author) {
        this.seoForMissingAuthor();
        return;
      }
      this.seo.set(
        {
          title: author.name,
          description: author.bio.slice(0, 300),
          path: '/authors/' + author.slug,
          image: author.photoUrl,
          type: 'profile',
        },
        this.language.code(),
      );
      this.seo.setStructuredData([
        {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: author.name,
          description: author.bio.slice(0, 300),
          nationality: author.country ?? undefined,
          url: author.website ?? undefined,
        },
        breadcrumbData([
          { name: this.transloco.translate('nav.home'), url: this.seo.url(this.language.code(), '') },
          {
            name: this.transloco.translate('nav.authors'),
            url: this.seo.url(this.language.code(), '/authors'),
          },
          {
            name: author.name,
            url: this.seo.url(this.language.code(), '/authors/' + author.slug),
          },
        ]),
      ]);
    });
  }

  /** A writer who is not there must answer 404, not a page with an empty frame. */
  private seoForMissingAuthor(): void {
    if (this.result.error()?.status !== 404) {
      return;
    }
    this.seo.setStructuredData(null);
    this.seo.set(
      {
        title: this.transloco.translate('authors.gone.title'),
        path: '/authors',
        noindex: true,
        status: 404,
      },
      this.language.code(),
    );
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

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('');
  }
}
