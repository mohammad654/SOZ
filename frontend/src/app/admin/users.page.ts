import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminUserRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/**
 * Accounts and roles, for the owner only. The last owner who is still active cannot be
 * downgraded or blocked, which the server refuses even if this screen tries (§11).
 */
@Component({
  selector: 'soz-admin-users-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'admin.nav.users' | transloco }}</h1>

    <form class="mt-6 flex flex-wrap items-end gap-4" (ngSubmit)="apply()">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'admin.filter.search' | transloco }}</span>
        <input name="search" dir="ltr" [(ngModel)]="searchDraft" class="min-h-[44px] border border-line px-3 py-2" />
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'admin.user.role' | transloco }}</span>
        <select name="role" [(ngModel)]="roleDraft" class="min-h-[44px] border border-line px-3 py-2">
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of roles; track value) {
            <option [value]="value">{{ 'role.' + value | transloco }}</option>
          }
        </select>
      </label>
      <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper">
        {{ 'admin.filter.apply' | transloco }}
      </button>
    </form>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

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
        <caption class="sr-only">{{ 'admin.nav.users' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.user.email' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.user.name' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.user.role' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.user.lastSignIn' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td dir="ltr">
                {{ row.email }}
                @if (!row.emailVerified) {
                  <span class="block text-sm">{{ 'admin.user.notVerified' | transloco }}</span>
                }
                @if (!row.enabled) {
                  <span class="block text-sm">{{ 'admin.user.blocked' | transloco }}</span>
                }
              </td>
              <td>{{ row.firstName }} {{ row.lastName }}</td>
              <td>
                <select
                  [name]="'role' + row.id"
                  [attr.aria-label]="('admin.user.role' | transloco) + ': ' + row.email"
                  [ngModel]="row.role"
                  (ngModelChange)="changeRole(row.id, $event)"
                  [disabled]="busy()"
                  class="min-h-[44px] border border-line px-3 py-2"
                >
                  @for (value of roles; track value) {
                    <option [value]="value">{{ 'role.' + value | transloco }}</option>
                  }
                </select>
              </td>
              <td>{{ row.lastSignInAt ? moment(row.lastSignInAt) : '–' }}</td>
              <td class="text-end">
                <button
                  type="button"
                  class="min-h-[44px] underline"
                  [disabled]="busy()"
                  (click)="setEnabled(row.id, !row.enabled)"
                >
                  {{ (row.enabled ? 'admin.user.block' : 'admin.user.unblock') | transloco }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminUsersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly roles = ['READER', 'WRITER', 'STAFF', 'OWNER'];
  protected searchDraft = '';
  protected roleDraft = '';
  private readonly query = signal({ search: '', role: '' });

  protected readonly rows = signal<readonly AdminUserRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() =>
    this.api.users(
      this.query().search === '' ? null : this.query().search,
      this.query().role === '' ? null : this.query().role,
    ),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.users'), path: '/admin/users', noindex: true },
      this.language.code(),
    );
    effect(() => {
      const rows = this.result.data();
      if (rows) {
        this.rows.set(rows);
      }
    });
  }

  protected apply(): void {
    this.query.set({ search: this.searchDraft.trim(), role: this.roleDraft });
    this.result.reload();
  }

  protected changeRole(id: number, role: string): void {
    this.send(this.api.changeRole(id, role));
  }

  protected setEnabled(id: number, enabled: boolean): void {
    this.send(this.api.setEnabled(id, enabled));
  }

  private send(call: ReturnType<AdminApiService['changeRole']>): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    call.subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.result.reload();
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
