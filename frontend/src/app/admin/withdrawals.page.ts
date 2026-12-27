import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { WithdrawalRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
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
  listPage,
} from './admin-ui';

/** Withdrawals a reader asked for (D-10). Handling one is a note, never a deletion. */
@Component({
  selector: 'soz-admin-withdrawals-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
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
    <soz-admin-header [title]="'admin.nav.withdrawals' | transloco" (refresh)="refresh()" />
    <p class="mt-3 measure opacity-80">{{ 'admin.withdrawal.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.withdrawal.table' | transloco">
      <soz-admin-size
        [fieldId]="'withdrawal-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'withdrawal-search'"
          [placeholder]="'admin.withdrawal.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || filter() !== '') {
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
    } @else if (shownRows(); as withdrawals) {
      @if (withdrawals.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.withdrawal.empty.title' | transloco"
          [description]="'admin.withdrawal.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.withdrawals' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.order.number' | transloco }}</th>
                <th scope="col">{{ 'admin.user.email' | transloco }}</th>
                <th scope="col">{{ 'admin.order.status' | transloco }}</th>
                <th scope="col">{{ 'admin.withdrawal.confirmedAt' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'orders', row.orderId]"
                      class="link fw-semibold"
                      dir="ltr"
                    >{{ row.orderNumber }}</a>
                  </td>
                  <td class="fs-sm" dir="ltr">{{ row.email }}</td>
                  <td>
                    <soz-status
                      [label]="(row.handledAt ? 'admin.message.handled' : 'admin.message.open') | transloco"
                      [tone]="row.handledAt ? 'done' : 'wait'"
                    />
                  </td>
                  <td class="text-nowrap fs-sm">{{ moment(row.confirmedAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.withdrawal.details' | transloco"
                        [title]="'admin.withdrawal.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [disabled]="row.handledAt !== null"
                        [attr.aria-label]="'admin.withdrawal.handle' | transloco"
                        [title]="'admin.withdrawal.handle' | transloco"
                        (click)="handleOn(row)"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </button>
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

    @if (shown(); as row) {
      <soz-modal
        [title]="'admin.withdrawal.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.order.number' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold" dir="ltr">{{ row.orderNumber }}</span>
            <span class="d-block fs-sm opacity-70" dir="ltr">{{ row.email }}</span>
          </span>
          <soz-status
            [label]="(row.handledAt ? 'admin.message.handled' : 'admin.message.open') | transloco"
            [tone]="row.handledAt ? 'done' : 'wait'"
          />
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.withdrawal.confirmedAt' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ moment(row.confirmedAt) }}</dd>
          </div>
          @if (row.handledAt) {
            <div class="panel panel-round border border-line p-4">
              <dt class="eyebrow mb-1">{{ 'admin.withdrawal.handledAt' | transloco }}</dt>
              <dd class="mb-0 fs-lg">{{ moment(row.handledAt) }}</dd>
              @if (row.note) {
                <dd class="mb-0 fs-sm opacity-70">{{ row.note }}</dd>
              }
            </div>
          }
        </dl>
        @if (row.reason) {
          <div class="panel panel-round border border-line p-4">
            <p class="eyebrow mb-1">{{ 'admin.withdrawal.reason' | transloco }}</p>
            <p class="mb-0 measure">{{ row.reason }}</p>
          </div>
        }
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'orders', row.orderId]"
          (click)="shown.set(null)"
        >{{ 'admin.order.openFull' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- Handling is a note beside the request; nothing is removed. -->
    @if (handling(); as row) {
      <soz-modal
        [title]="'admin.withdrawal.handle' | transloco"
        [closeLabel]="'action.close' | transloco"
        (closed)="handling.set(null)"
      >
        <p class="mb-3 fw-semibold" dir="ltr">{{ row.orderNumber }}</p>
        <label class="form-label fs-sm fw-medium" for="withdrawal-note">
          {{ 'admin.order.note' | transloco }}
        </label>
        <input id="withdrawal-note" name="note" class="form-control" [(ngModel)]="note" />
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="handling.set(null)">
          {{ 'action.cancel' | transloco }}
        </button>
        <button
          modalFooter
          type="button"
          class="btn btn-primary btn-sm"
          [disabled]="busy()"
          (click)="handle(row)"
        >{{ 'admin.withdrawal.handle' | transloco }}</button>
      </soz-modal>
    }
  `,
})
export class AdminWithdrawalsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly rows = signal<readonly WithdrawalRow[]>([]);
  protected readonly shown = signal<WithdrawalRow | null>(null);
  protected readonly handling = signal<WithdrawalRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected note = '';

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for every request, 'open' for what still waits, 'done' for what is handled. */
  protected readonly filter = signal('open');

  /** Everything at once, so the tiles can count it and the filter stays in the browser. */
  protected readonly result = load(() => this.api.withdrawals(false));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'return',
        tone: 'primary',
      },
      {
        key: 'open',
        label: this.transloco.translate('admin.message.open'),
        count: rows.filter((row) => row.handledAt === null).length,
        icon: 'clock',
        tone: 'wait',
      },
      {
        key: 'done',
        label: this.transloco.translate('admin.message.handled'),
        count: rows.filter((row) => row.handledAt !== null).length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
    ];
  });

  protected readonly shownRows = computed<readonly WithdrawalRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.orderNumber.toLowerCase().includes(needle) ||
        row.email.toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'open' && row.handledAt === null) ||
        (this.filter() === 'done' && row.handledAt !== null);
      return matches && fits;
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.filter.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.shownRows());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.withdrawals'),
        path: '/admin/withdrawals',
        noindex: true,
      },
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
    this.filter.set('');
    this.list.reset();
  }

  protected handleOn(row: WithdrawalRow): void {
    this.problem.set(null);
    this.note = '';
    this.handling.set(row);
  }

  protected handle(row: WithdrawalRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const note = this.note.trim();
    this.api.handleWithdrawal(row.id, note === '' ? null : note).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.handling.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
