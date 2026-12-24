import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { PublicApiService } from '../core/api/public-api.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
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
      <div class="shell py-16"><soz-loading [label]="'state.loading' | transloco" /></div>
    } @else if (result.error(); as problem) {
      <div class="shell py-16">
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
      <article class="shell max-w-3xl py-12">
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
      </article>
    }
  `,
})
export class WrittenPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.page(params.get('slug') ?? ''))),
  );

  private readonly page = computed(() => this.result.data());

  constructor() {
    effect(() => {
      const page = this.page();
      if (!page) {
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
    });
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
