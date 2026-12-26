import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/** The writers and translators, and which account belongs to which name (§11). */
@Component({
  selector: 'soz-admin-authors-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-4">
      <h1>{{ 'admin.nav.authors' | transloco }}</h1>
      <a
        [routerLink]="['/', language.code(), 'admin', 'authors', 'new']"
        class="min-h-44 bg-cloth px-4 py-2 text-gold"
      >{{ 'admin.author.add' | transloco }}</a>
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
    } @else if (result.data(); as authors) {
      @if (authors.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.author.empty.title' | transloco"
          [description]="'admin.author.empty.description' | transloco"
        />
      } @else {
        <table class="soz-table mt-8 w-100">
          <caption class="visually-hidden">{{ 'admin.nav.authors' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'admin.author.name' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.author.account' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.author.books' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.author.onSite' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.author.changed' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (author of authors; track author.id) {
              <tr>
                <td>
                  <a
                    [routerLink]="['/', language.code(), 'admin', 'authors', author.id]"
                    class="link"
                  >{{ author.name }}</a>
                  <span class="d-block fs-sm opacity-70" dir="ltr">{{ author.slug }}</span>
                </td>
                <td dir="ltr">{{ author.email ?? '-' }}</td>
                <td class="numeric text-end">{{ author.books }}</td>
                <td>{{ (author.published ? 'admin.yes' : 'admin.no') | transloco }}</td>
                <td>{{ date(author.updatedAt) }}</td>
              </tr>
            }
          </tbody>
        </table>
      }
    }
  `,
})
export class AdminAuthorsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.authors());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.authors'),
        path: '/admin/authors',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
