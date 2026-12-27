import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminUserRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent, IconName } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import {
  AdminBarComponent,
  AdminHeaderComponent,
  AdminSearchComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  initialsOf,
  listPage,
} from './admin-ui';

const ROLES = ['READER', 'WRITER', 'STAFF', 'OWNER'];

const ROLE_ICONS: Readonly<Record<string, IconName>> = {
  '': 'users',
  READER: 'user',
  WRITER: 'feather',
  STAFF: 'shield',
  OWNER: 'award',
};

/**
 * Accounts and roles, for the owner only. The last owner who is still active cannot be
 * downgraded or blocked, which the server refuses even if this screen tries (§11).
 */
@Component({
  selector: 'soz-admin-users-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    IconComponent,
    ModalComponent,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    AdminSizeComponent,
    PagerComponent,
    AdminSearchComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.users' | transloco" (refresh)="refresh()" />

    <soz-admin-tiles [tiles]="tiles()" [active]="role()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.user.table' | transloco">
      <soz-admin-size
        [fieldId]="'user-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'user-search'"
          [placeholder]="'admin.user.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || role() !== '') {
          <button type="button" class="btn btn-quiet btn-sm" (click)="clear()">
            {{ 'admin.filter.clear' | transloco }}
          </button>
        }
      </form>
    </soz-admin-bar>

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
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
    } @else if (shownRows(); as users) {
      @if (users.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.user.empty.title' | transloco"
          [description]="'admin.user.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.users' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.user.email' | transloco }}</th>
                <th scope="col">{{ 'admin.user.role' | transloco }}</th>
                <th scope="col">{{ 'admin.user.account' | transloco }}</th>
                <th scope="col">{{ 'admin.user.lastSignIn' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(row) }}</span>
                      <span class="min-w-0">
                        <span class="d-block text-truncate" dir="ltr">{{ row.email }}</span>
                        <span class="d-block text-truncate fs-sm opacity-70">
                          {{ row.firstName }} {{ row.lastName }}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td>
                    @if (editing() === row.id) {
                      <label class="visually-hidden" [for]="'row-role-' + row.id">
                        {{ 'admin.user.role' | transloco }}
                      </label>
                      <select
                        [id]="'row-role-' + row.id"
                        class="form-select form-select-sm"
                        [ngModel]="draftRole()"
                        [ngModelOptions]="{ standalone: true }"
                        (ngModelChange)="draftRole.set($event)"
                      >
                        @for (value of roles; track value) {
                          <option [value]="value">{{ 'role.' + value | transloco }}</option>
                        }
                      </select>
                    } @else {
                      {{ 'role.' + row.role | transloco }}
                    }
                  </td>
                  <td>
                    @if (editing() === row.id) {
                      <label class="visually-hidden" [for]="'row-enabled-' + row.id">
                        {{ 'admin.user.account' | transloco }}
                      </label>
                      <select
                        [id]="'row-enabled-' + row.id"
                        class="form-select form-select-sm"
                        [ngModel]="draftEnabled() ? 'true' : 'false'"
                        [ngModelOptions]="{ standalone: true }"
                        (ngModelChange)="draftEnabled.set($event === 'true')"
                      >
                        <option value="true">{{ 'admin.user.active' | transloco }}</option>
                        <option value="false">{{ 'admin.user.blocked' | transloco }}</option>
                      </select>
                    } @else {
                      <soz-status
                        [label]="(row.enabled ? 'admin.user.active' : 'admin.user.blocked') | transloco"
                        [tone]="row.enabled ? 'done' : 'attention'"
                      />
                      @if (!row.emailVerified) {
                        <span class="d-block mt-1 fs-sm opacity-70">
                          {{ 'admin.user.notVerified' | transloco }}
                        </span>
                      }
                    }
                  </td>
                  <td class="text-nowrap fs-sm">
                    {{ row.lastSignInAt ? moment(row.lastSignInAt) : '—' }}
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      @if (editing() === row.id) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-ok"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.save' | transloco"
                          [title]="'action.save' | transloco"
                          (click)="save(row)"
                        >
                          <soz-icon [name]="'check'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.cancel' | transloco"
                          [title]="'action.cancel' | transloco"
                          (click)="editing.set(null)"
                        >
                          <soz-icon [name]="'close'" [size]="20" />
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="btn-icon btn-icon-info"
                          [attr.aria-label]="'admin.user.details' | transloco"
                          [title]="'admin.user.details' | transloco"
                          (click)="shown.set(row)"
                        >
                          <soz-icon [name]="'eye'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon btn-icon-primary"
                          [attr.aria-label]="'action.edit' | transloco"
                          [title]="'action.edit' | transloco"
                          (click)="edit(row)"
                        >
                          <soz-icon [name]="'edit'" [size]="20" />
                        </button>
                      }
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <soz-pager
          class="mt-8 d-block"
          [page]="list.page()"
          [totalPages]="list.totalPages()"
          [label]="'state.pager' | transloco"
          (goTo)="list.goTo($event)"
        />
      }
    }

    @if (shown(); as user) {
      <soz-modal
        [title]="'admin.user.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-flex align-items-center gap-3 min-w-0">
            <span class="avatar" aria-hidden="true">{{ initials(user) }}</span>
            <span class="d-block min-w-0">
              <span class="eyebrow d-block mb-1">{{ 'admin.user.email' | transloco }}</span>
              <span class="d-block fs-xl fw-semibold" dir="ltr">{{ user.email }}</span>
              <span class="d-block fs-sm opacity-70">{{ user.firstName }} {{ user.lastName }}</span>
            </span>
          </span>
          <soz-status
            [label]="(user.enabled ? 'admin.user.active' : 'admin.user.blocked') | transloco"
            [tone]="user.enabled ? 'done' : 'attention'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.user.role' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'role.' + user.role | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.user.lastSignIn' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ user.lastSignInAt ? moment(user.lastSignInAt) : '—' }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.user.verified' | transloco }}</dt>
            <dd class="mb-0 fs-lg">
              {{ (user.emailVerified ? 'admin.yes' : 'admin.no') | transloco }}
            </dd>
          </div>
        </dl>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class AdminUsersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly roles = ROLES;
  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly role = signal('');

  protected readonly rows = signal<readonly AdminUserRow[]>([]);
  protected readonly shown = signal<AdminUserRow | null>(null);
  protected readonly editing = signal<number | null>(null);
  protected readonly draftRole = signal('');
  protected readonly draftEnabled = signal(true);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** Every account at once, so the tiles can count them and the filter stays in the browser. */
  protected readonly result = load(() => this.api.users(null, null));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    const tiles: AdminTile[] = [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: ROLE_ICONS[''],
        tone: 'primary',
      },
    ];
    for (const role of ROLES) {
      tiles.push({
        key: role,
        label: this.transloco.translate('role.' + role),
        count: rows.filter((row) => row.role === role).length,
        icon: ROLE_ICONS[role] ?? 'user',
        tone: role === 'OWNER' ? 'ok' : role === 'STAFF' ? 'info' : '',
      });
    }
    return tiles;
  });

  protected readonly shownRows = computed<readonly AdminUserRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const name = `${row.firstName ?? ''} ${row.lastName ?? ''}`.toLowerCase();
      const matches =
        needle === '' || row.email.toLowerCase().includes(needle) || name.includes(needle);
      return matches && (this.role() === '' || row.role === this.role());
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.role.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.shownRows());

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

  protected refresh(): void {
    this.result.reload();
  }

  protected apply(): void {
    this.search.set(this.searchDraft.trim());
    this.list.reset();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.search.set('');
    this.role.set('');
    this.list.reset();
  }

  protected initials(row: AdminUserRow): string {
    return initialsOf(`${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(), row.email);
  }

  protected edit(row: AdminUserRow): void {
    this.problem.set(null);
    this.draftRole.set(row.role);
    this.draftEnabled.set(row.enabled);
    this.editing.set(row.id);
  }

  /**
   * The row changes the role and whether the account may sign in. The role goes first, so an
   * account that is blocked in the same breath keeps the role it was given.
   */
  protected save(row: AdminUserRow): void {
    if (this.busy()) {
      return;
    }
    const roleChanged = this.draftRole() !== row.role;
    const enabledChanged = this.draftEnabled() !== row.enabled;
    if (!roleChanged && !enabledChanged) {
      this.editing.set(null);
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const first = roleChanged
      ? this.api.changeRole(row.id, this.draftRole())
      : this.api.setEnabled(row.id, this.draftEnabled());
    first.subscribe({
      next: (rows) => {
        this.rows.set(rows);
        if (roleChanged && enabledChanged) {
          this.api.setEnabled(row.id, this.draftEnabled()).subscribe({
            next: (after) => this.done(after),
            error: (error: unknown) => this.failed(error),
          });
        } else {
          this.done(rows);
        }
      },
      error: (error: unknown) => this.failed(error),
    });
  }

  private done(rows: readonly AdminUserRow[]): void {
    this.rows.set(rows);
    this.busy.set(false);
    this.editing.set(null);
    this.toasts.show(this.transloco.translate('admin.saved'));
  }

  private failed(error: unknown): void {
    this.problem.set(ApiError.from(error).messageKey);
    this.busy.set(false);
    this.editing.set(null);
    this.result.reload();
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
