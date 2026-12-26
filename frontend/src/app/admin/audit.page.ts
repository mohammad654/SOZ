import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PagerComponent } from '../ui/pager';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** The audit log: who did what, and when. Read-only, for the owner (§11). */
@Component({
  selector: 'soz-admin-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, PagerComponent, LoadingComponent, ErrorStateComponent, NumberPipe],
  template: `
    <h1>{{ 'admin.nav.audit' | transloco }}</h1>

    <label class="mt-6 d-flex mw-sm flex-column gap-1.5">
      <span class="fs-sm fw-medium">{{ 'admin.audit.action' | transloco }}</span>
      <select
        name="action"
        [ngModel]="action()"
        (ngModelChange)="setAction($event)"
        class="min-h-44 border border-line px-3 py-2"
        dir="ltr"
      >
        <option value="">{{ 'admin.filter.all' | transloco }}</option>
        @for (value of actions.data() ?? []; track value) {
          <option [value]="value">{{ value }}</option>
        }
      </select>
    </label>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as paged) {
      <table class="soz-table mt-8 w-100">
        <caption class="visually-hidden">{{ 'admin.nav.audit' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.audit.when' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.audit.who' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.audit.action' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.audit.what' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of paged.items; track row.id) {
            <tr>
              <td>{{ moment(row.at) }}</td>
              <td dir="ltr">{{ row.actorEmail ?? '–' }}</td>
              <td dir="ltr">{{ row.action }}</td>
              <td dir="ltr">
                @if (row.entityType) {
                  <span>{{ row.entityType }} {{ row.entityId }}</span>
                }
                <span class="d-block fs-sm opacity-70">{{ detail(row.detail) }}</span>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <soz-pager
        class="mt-10 d-block"
        [page]="paged.page"
        [totalPages]="paged.totalPages"
        [label]="'state.pager' | transloco"
        [previousLabel]="'action.previous' | transloco"
        [nextLabel]="'action.next' | transloco"
        [positionLabel]="
          'state.pagePosition' | transloco: { page: paged.page + 1 | num, total: paged.totalPages | num }
        "
        (goTo)="goTo($event)"
      />
    }
  `,
})
export class AdminAuditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly action = signal('');
  private readonly page = signal(0);

  protected readonly actions = load(() => this.api.auditActions());
  protected readonly result = load(() =>
    this.api.audit(this.action() === '' ? null : this.action(), this.page()),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.audit'), path: '/admin/audit', noindex: true },
      this.language.code(),
    );
  }

  protected setAction(value: string): void {
    this.action.set(value);
    this.page.set(0);
    this.result.reload();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected detail(detail: Record<string, unknown>): string {
    return Object.entries(detail)
      .map(([key, value]) => `${key}=${String(value)}`)
      .join(' · ');
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
