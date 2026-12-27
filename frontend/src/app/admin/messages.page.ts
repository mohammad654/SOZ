import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { MessageRow } from '../core/api/admin.models';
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
  AdminConfirmComponent,
  AdminHeaderComponent,
  AdminSearchComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  initialsOf,
  listPage,
} from './admin-ui';

/** What came in through the contact form: read it, mark it handled, clear it away. */
@Component({
  selector: 'soz-admin-messages-page',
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
    AdminConfirmComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.messages' | transloco" (refresh)="refresh()" />

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.message.table' | transloco">
      <soz-admin-size
        [fieldId]="'message-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'message-search'"
          [placeholder]="'admin.message.searchHint' | transloco"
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
    } @else if (shownRows(); as messages) {
      @if (messages.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.message.empty.title' | transloco"
          [description]="'admin.message.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.messages' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.message.subject' | transloco }}</th>
                <th scope="col">{{ 'admin.message.from' | transloco }}</th>
                <th scope="col">{{ 'admin.message.kind' | transloco }}</th>
                <th scope="col">{{ 'admin.order.status' | transloco }}</th>
                <th scope="col">{{ 'admin.order.date' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <span class="d-block fw-semibold">
                      {{ row.subject ?? ('admin.message.noSubject' | transloco) }}
                    </span>
                    <span class="d-block text-truncate fs-sm opacity-70">{{ row.message }}</span>
                  </td>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(row) }}</span>
                      <span class="min-w-0">
                        <span class="d-block text-truncate">{{ row.name }}</span>
                        <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ row.email }}</span>
                      </span>
                    </span>
                  </td>
                  <td class="fs-sm">{{ 'messageKind.' + row.kind | transloco }}</td>
                  <td>
                    <soz-status
                      [label]="(row.handledAt ? 'admin.message.handled' : 'admin.message.open') | transloco"
                      [tone]="row.handledAt ? 'done' : 'wait'"
                    />
                  </td>
                  <td class="text-nowrap fs-sm">{{ moment(row.createdAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.message.details' | transloco"
                        [title]="'admin.message.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [disabled]="row.handledAt !== null || busy()"
                        [attr.aria-label]="'admin.message.handle' | transloco"
                        [title]="'admin.message.handle' | transloco"
                        (click)="handle(row)"
                      >
                        <soz-icon [name]="'check'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="row.handledAt === null || busy()"
                        [attr.aria-label]="'admin.message.delete' | transloco"
                        [title]="'admin.message.delete' | transloco"
                        (click)="asked.set(row)"
                      >
                        <soz-icon [name]="'delete'" [size]="20" />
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
        [title]="'admin.message.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.message.subject' | transloco }}</span>
            <span class="d-block fs-xl fw-semibold">
              {{ row.subject ?? ('admin.message.noSubject' | transloco) }}
            </span>
          </span>
          <soz-status
            [label]="(row.handledAt ? 'admin.message.handled' : 'admin.message.open') | transloco"
            [tone]="row.handledAt ? 'done' : 'wait'"
          />
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.message.from' | transloco }}</dt>
            <dd class="mb-0">
              <span class="d-block fs-lg">{{ row.name }}</span>
              <span class="d-block fs-sm opacity-70" dir="ltr">{{ row.email }}</span>
              @if (row.phone) {
                <span class="d-block fs-sm opacity-70" dir="ltr">{{ row.phone }}</span>
              }
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.date' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ moment(row.createdAt) }}</dd>
            <dd class="mb-0 fs-sm opacity-70">
              {{ 'messageKind.' + row.kind | transloco }} · {{ 'language.' + row.locale | transloco }}
            </dd>
            @if (row.handledAt) {
              <dd class="mb-0 fs-sm opacity-70">
                {{ 'admin.message.handledAt' | transloco }}: {{ moment(row.handledAt) }}
                @if (row.handledBy) {
                  <span dir="ltr"> · {{ row.handledBy }}</span>
                }
              </dd>
            }
          </div>
        </dl>
        <div class="panel panel-round border border-line p-4">
          <p class="mb-0 measure text-preline">{{ row.message }}</p>
        </div>
        @if (!row.handledAt) {
          <button
            modalFooter
            type="button"
            class="btn btn-secondary btn-sm"
            [disabled]="busy()"
            (click)="handle(row)"
          >{{ 'admin.message.handle' | transloco }}</button>
        }
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as row) {
      <soz-admin-confirm
        [title]="'admin.message.delete' | transloco"
        [text]="'admin.message.delete.text' | transloco: { name: row.name }"
        [confirmLabel]="'admin.message.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(row)"
      />
    }
  `,
})
export class AdminMessagesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly rows = signal<readonly MessageRow[]>([]);
  protected readonly shown = signal<MessageRow | null>(null);
  protected readonly asked = signal<MessageRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for everything that came in, 'open' for what still waits, 'done' for what is handled. */
  protected readonly filter = signal('open');

  /** Everything at once, so the tiles can count it and the filter stays in the browser. */
  protected readonly result = load(() => this.api.messages(false));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'mail',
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

  protected readonly shownRows = computed<readonly MessageRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.name.toLowerCase().includes(needle) ||
        row.email.toLowerCase().includes(needle) ||
        (row.subject ?? '').toLowerCase().includes(needle) ||
        row.message.toLowerCase().includes(needle);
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
        title: this.transloco.translate('admin.nav.messages'),
        path: '/admin/messages',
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

  protected initials(row: MessageRow): string {
    return initialsOf(row.name, row.email);
  }

  protected handle(row: MessageRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.handleMessage(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.shown.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  /** Only a handled message is cleared away; the API checks that again. */
  protected remove(row: MessageRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteMessage(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.message.removed'), 'done');
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
