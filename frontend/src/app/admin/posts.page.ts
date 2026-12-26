import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/** News and events, in one list because they are the same kind of page with a different type. */
@Component({
  selector: 'soz-admin-posts-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-4">
      <h1>{{ 'admin.nav.posts' | transloco }}</h1>
      <a
        [routerLink]="['/', language.code(), 'admin', 'posts', 'new']"
        class="min-h-44 bg-cloth px-4 py-2 text-gold"
      >{{ 'admin.post.add' | transloco }}</a>
    </div>

    <div class="mt-6 d-flex flex-wrap gap-4">
      <label class="d-flex flex-column gap-1.5">
        <span class="fs-sm fw-medium">{{ 'admin.post.type' | transloco }}</span>
        <select
          name="type"
          [ngModel]="type()"
          (ngModelChange)="setType($event)"
          class="min-h-44 border border-line px-3 py-2"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of types; track value) {
            <option [value]="value">{{ 'news.type.' + value | transloco }}</option>
          }
        </select>
      </label>
      <label class="d-flex flex-column gap-1.5">
        <span class="fs-sm fw-medium">{{ 'admin.post.status' | transloco }}</span>
        <select
          name="status"
          [ngModel]="status()"
          (ngModelChange)="setStatus($event)"
          class="min-h-44 border border-line px-3 py-2"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of statuses; track value) {
            <option [value]="value">{{ 'contentStatus.' + value | transloco }}</option>
          }
        </select>
      </label>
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
    } @else if ((result.data() ?? []).length === 0) {
      <soz-empty-state
        class="mt-8 d-block"
        [title]="'admin.post.empty.title' | transloco"
        [description]="'admin.post.empty.description' | transloco"
      />
    } @else {
      <table class="soz-table mt-8 w-100">
        <caption class="visually-hidden">{{ 'admin.nav.posts' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.post.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.post.type' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.post.status' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.post.when' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.text.missing' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (post of result.data() ?? []; track post.id) {
            <tr>
              <td>
                <a
                  [routerLink]="['/', language.code(), 'admin', 'posts', post.id]"
                  class="link"
                >{{ post.title }}</a>
                <span class="d-block fs-sm opacity-70" dir="ltr">{{ post.slug }}</span>
              </td>
              <td>{{ 'news.type.' + post.type | transloco }}</td>
              <td>{{ 'contentStatus.' + post.status | transloco }}</td>
              <td>
                {{ post.eventAt ? date(post.eventAt) : post.publishedAt ? date(post.publishedAt) : '–' }}
              </td>
              <td>
                @if (post.missingLanguages.length === 0) {
                  <span>–</span>
                } @else {
                  <span dir="ltr">{{ post.missingLanguages.join(', ') }}</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminPostsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly types = ['NEWS', 'PRESENTATION', 'SIGNING', 'CULTURE', 'FAIR', 'INTERVIEW'];
  protected readonly statuses = ['DRAFT', 'PUBLISHED'];
  protected readonly type = signal('');
  protected readonly status = signal('');

  protected readonly result = load(() =>
    this.api.posts(this.type() === '' ? null : this.type(), this.status() === '' ? null : this.status()),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.posts'), path: '/admin/posts', noindex: true },
      this.language.code(),
    );
  }

  protected setType(value: string): void {
    this.type.set(value);
    this.result.reload();
  }

  protected setStatus(value: string): void {
    this.status.set(value);
    this.result.reload();
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
