import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { PublicApiService } from '../core/api/public-api.service';
import { ConsentService } from '../core/consent.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { breadcrumbData } from '../core/structured-data';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * A written page from the database: the legal pages and anything else the admin writes (§13).
 * A page still marked as a draft says so at the top, so nobody reads a concept as final text.
 */
@Component({
  selector: 'soz-written-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    @if (result.loading()) {
      <div class="shell section"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell section">
        <soz-error-state
          [title]="
            problem.status === 404 ? ('page.gone.title' | transloco) : ('state.error.title' | transloco)
          "
          [description]="
            problem.status === 404
              ? ('page.gone.description' | transloco)
              : ('state.error.description' | transloco)
          "
          [retryLabel]="problem.status === 404 ? '' : ('action.retry' | transloco)"
          (retry)="result.reload()"
        />
      </div>
    } @else if (result.data(); as page) {
      <article class="shell section-tight max-w-3xl">
        <h1 dir="auto">{{ page.title }}</h1>
        @if (page.concept) {
          <p class="mt-4 border-2 border-ink px-4 py-3 text-sm font-medium">
            {{ 'page.concept' | transloco }}
          </p>
        }
        <p class="mt-3 text-sm opacity-70">
          {{ 'page.updated' | transloco: { date: date(page.updatedAt) } }}
        </p>
        <div
          class="mt-8 measure whitespace-pre-line"
          [attr.lang]="page.bodyLanguage"
          dir="auto"
        >{{ page.body }}</div>

        @if (page.slug === 'cookiebeleid') {
          <section class="mt-10 border-t-2 border-ink pt-6">
            <h2 class="text-lg">{{ 'cookie.choice.title' | transloco }}</h2>
            <p class="mt-2 measure">
              {{ 'cookie.choice.' + consent.choice() | transloco }}
            </p>
            <button
              type="button"
              class="btn btn-outline btn-sm border-ink mt-4"
              (click)="askAgain()"
            >{{ 'cookie.choice.reset' | transloco }}</button>
          </section>
        }
      </article>
    }
  `,
})
export class WrittenPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly consent = inject(ConsentService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);
  private readonly seo = inject(SeoService);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.page(params.get('slug') ?? ''))),
  );

  private readonly page = computed(() => this.result.data());

  /** The cookie question comes back, so a visitor can change their mind (D-16). */
  protected askAgain(): void {
    this.consent.reset();
  }

  constructor() {
    effect(() => {
      const page = this.page();
      if (!page) {
        this.seoForMissingPage();
        return;
      }
      this.seo.set(
        {
          title: page.title,
          description: page.body.slice(0, 200),
          path: '/pages/' + page.slug,
          noindex: page.concept,
        },
        this.language.code(),
      );
      this.seo.setStructuredData(
        breadcrumbData([
          { name: this.transloco.translate('nav.home'), url: this.seo.url(this.language.code(), '') },
          { name: page.title, url: this.seo.url(this.language.code(), '/pages/' + page.slug) },
        ]),
      );
    });
  }

  /** A page that is not there must answer 404 from the server, not a friendly 200. */
  private seoForMissingPage(): void {
    if (this.result.error()?.status !== 404) {
      return;
    }
    this.seo.setStructuredData(null);
    this.seo.set(
      {
        title: this.transloco.translate('page.gone.title'),
        path: '/pages',
        noindex: true,
        status: 404,
      },
      this.language.code(),
    );
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
