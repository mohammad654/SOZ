import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/** The written pages: about, service, legal. A legal page stays a draft until someone checks it. */
@Component({
  selector: 'soz-admin-pages-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1>{{ 'admin.nav.pages' | transloco }}</h1>
      <a
        [routerLink]="['/', language.code(), 'admin', 'pages', 'new']"
        class="min-h-[44px] bg-cloth px-4 py-2 text-paper"
      >{{ 'admin.page.add' | transloco }}</a>
    </div>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else {
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'admin.nav.pages' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.page.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.post.status' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.page.legal' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.text.missing' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.author.changed' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (page of result.data() ?? []; track page.id) {
            <tr>
              <td>
                <a
                  [routerLink]="['/', language.code(), 'admin', 'pages', page.id]"
                  class="underline"
                >{{ page.title }}</a>
                <span class="block text-sm opacity-70" dir="ltr">{{ page.slug }}</span>
              </td>
              <td>{{ 'contentStatus.' + page.status | transloco }}</td>
              <td>
                {{ (page.legal ? 'admin.yes' : 'admin.no') | transloco }}
                @if (page.concept) {
                  <span class="block text-sm">{{ 'admin.page.concept' | transloco }}</span>
                }
              </td>
              <td>
                @if (page.missingLanguages.length === 0) {
                  <span>–</span>
                } @else {
                  <span dir="ltr">{{ page.missingLanguages.join(', ') }}</span>
                }
              </td>
              <td>{{ date(page.updatedAt) }}</td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminPagesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.pages());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.pages'), path: '/admin/pages', noindex: true },
      this.language.code(),
    );
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
