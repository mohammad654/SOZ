import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AuditRow } from '../core/api/admin.models';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { AdminBarComponent, AdminHeaderComponent, AdminSizeComponent, initialsOf } from './admin-ui';

/** The audit log: who did what, and when. Read-only, for the owner (§11). */
@Component({
  selector: 'soz-admin-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    IconComponent,
    ModalComponent,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminBarComponent,
    AdminSizeComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.audit' | transloco" (refresh)="refresh()" />

    <soz-admin-bar [title]="'admin.audit.table' | transloco">
      <soz-admin-size [fieldId]="'audit-size'" [value]="size()" (valueChange)="setSize($event)" />
      <label class="d-flex align-items-center gap-2">
        <span class="fs-sm fw-medium">{{ 'admin.audit.action' | transloco }}</span>
        <select
          id="audit-action"
          name="action"
          class="form-select form-select-sm w-auto"
          dir="ltr"
          [ngModel]="action()"
          (ngModelChange)="setAction($event)"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of actions.data() ?? []; track value) {
            <option [value]="value">{{ value }}</option>
          }
        </select>
      </label>
    </soz-admin-bar>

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
      @if (paged.items.length === 0) {
        <soz-empty-state
          class="mt-4 d-block"
          [title]="'admin.audit.empty.title' | transloco"
          [description]="'admin.audit.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.audit' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.audit.when' | transloco }}</th>
                <th scope="col">{{ 'admin.audit.who' | transloco }}</th>
                <th scope="col">{{ 'admin.audit.action' | transloco }}</th>
                <th scope="col">{{ 'admin.audit.what' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of paged.items; track row.id) {
                <tr>
                  <td class="text-nowrap fs-sm">{{ moment(row.at) }}</td>
                  <td>
                    <span class="d-flex align-items-center gap-2 min-w-0">
                      <span class="avatar" aria-hidden="true">{{ who(row) }}</span>
                      <span class="min-w-0 text-truncate fs-sm" dir="ltr">
                        {{ row.actorEmail ?? ('admin.audit.system' | transloco) }}
                      </span>
                    </span>
                  </td>
                  <td class="fs-sm" dir="ltr">{{ row.action }}</td>
                  <td dir="ltr">
                    @if (row.entityType) {
                      <span class="d-block fs-sm">{{ row.entityType }} {{ row.entityId }}</span>
                    }
                    <span class="d-block text-truncate fs-sm opacity-70">{{ detail(row.detail) }}</span>
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.audit.details' | transloco"
                        [title]="'admin.audit.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <soz-pager
        class="mt-10 d-block"
        [page]="paged.page"
        [totalPages]="paged.totalPages"
        [label]="'state.pager' | transloco"
        (goTo)="goTo($event)"
      />
    }

    @if (shown(); as row) {
      <soz-modal
        [title]="'admin.audit.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div class="panel panel-round border border-line p-4 mb-3">
          <span class="eyebrow d-block mb-1">{{ 'admin.audit.action' | transloco }}</span>
          <span class="d-block fs-xl fw-semibold" dir="ltr">{{ row.action }}</span>
          <span class="d-block fs-sm opacity-70">{{ moment(row.at) }}</span>
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.audit.who' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">
              {{ row.actorEmail ?? ('admin.audit.system' | transloco) }}
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.audit.what' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">
              @if (row.entityType) {
                {{ row.entityType }} {{ row.entityId }}
              } @else {
                –
              }
            </dd>
          </div>
        </dl>
        <div class="panel panel-round border border-line p-4">
          <p class="eyebrow mb-1">{{ 'admin.audit.detail' | transloco }}</p>
          <p class="mb-0 measure text-preline fs-sm" dir="ltr">{{ lines(row.detail) }}</p>
        </div>
      </soz-modal>
    }
  `,
})
export class AdminAuditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly action = signal('');
  protected readonly size = signal(10);
  protected readonly shown = signal<AuditRow | null>(null);
  private readonly page = signal(0);

  protected readonly actions = load(() => this.api.auditActions());
  protected readonly result = load(() =>
    this.api.audit(this.action() === '' ? null : this.action(), this.page(), this.size()),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.audit'), path: '/admin/audit', noindex: true },
      this.language.code(),
    );
  }

  protected refresh(): void {
    this.result.reload();
  }

  protected setAction(value: string): void {
    this.action.set(value);
    this.page.set(0);
    this.result.reload();
  }

  protected setSize(value: number): void {
    this.size.set(value);
    this.page.set(0);
    this.result.reload();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected who(row: AuditRow): string {
    return row.actorEmail ? initialsOf(row.actorEmail, row.actorEmail) : '–';
  }

  protected detail(detail: Record<string, unknown>): string {
    return Object.entries(detail)
      .map(([key, value]) => `${key}=${String(value)}`)
      .join(' · ');
  }

  protected lines(detail: Record<string, unknown>): string {
    const parts = Object.entries(detail).map(([key, value]) => `${key}: ${String(value)}`);
    return parts.length === 0 ? '–' : parts.join('\n');
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
