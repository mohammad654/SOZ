import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { ManuscriptRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { fileSaver } from '../core/download';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent, IconName } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone } from '../ui/status-label';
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

const STATUSES = ['RECEIVED', 'IN_REVIEW', 'ACCEPTED', 'DECLINED'];

const STATUS_ICONS: Readonly<Record<string, IconName>> = {
  '': 'list',
  RECEIVED: 'mail',
  IN_REVIEW: 'clock',
  ACCEPTED: 'check-circle-fill',
  DECLINED: 'x-circle-fill',
};

/** The tone a manuscript's status reads in, beside the word itself (§7). */
function manuscriptTone(status: string): StatusTone {
  switch (status) {
    case 'ACCEPTED':
      return 'done';
    case 'IN_REVIEW':
      return 'progress';
    case 'DECLINED':
      return 'attention';
    default:
      return 'wait';
  }
}

/** Manuscripts that came in: read, decide, and if accepted open a project straight away (§10). */
@Component({
  selector: 'soz-admin-manuscripts-page',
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
    <soz-admin-header [title]="'admin.nav.manuscripts' | transloco" (refresh)="refresh()" />

    <soz-admin-tiles [tiles]="tiles()" [active]="status()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.manuscript.table' | transloco">
      <soz-admin-size
        [fieldId]="'manuscript-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'manuscript-search'"
          [placeholder]="'admin.manuscript.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || status() !== '') {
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
    } @else if (shownRows(); as manuscripts) {
      @if (manuscripts.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.manuscript.empty.title' | transloco"
          [description]="'admin.manuscript.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.manuscripts' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.project.title' | transloco }}</th>
                <th scope="col">{{ 'admin.manuscript.sender' | transloco }}</th>
                <th scope="col">{{ 'admin.manuscript.status' | transloco }}</th>
                <th scope="col">{{ 'admin.order.date' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <span class="d-block fw-semibold">{{ row.title }}</span>
                    <span class="d-block fs-sm opacity-70">
                      {{ 'language.' + row.language | transloco }}
                      @if (row.genre) {
                        <span> · {{ row.genre }}</span>
                      }
                    </span>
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
                  <td>
                    <soz-status
                      [label]="'manuscriptStatus.' + row.status | transloco"
                      [tone]="tone(row.status)"
                    />
                  </td>
                  <td class="text-nowrap fs-sm">{{ moment(row.createdAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.manuscript.details' | transloco"
                        [title]="'admin.manuscript.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [disabled]="row.handledAt !== null"
                        [attr.aria-label]="'admin.manuscript.decision' | transloco"
                        [title]="'admin.manuscript.decision' | transloco"
                        (click)="decideOn(row)"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="row.status !== 'DECLINED' || busy()"
                        [attr.aria-label]="'admin.manuscript.delete' | transloco"
                        [title]="'admin.manuscript.delete' | transloco"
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
        [title]="'admin.manuscript.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.project.title' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold">{{ row.title }}</span>
          </span>
          <soz-status
            [label]="'manuscriptStatus.' + row.status | transloco"
            [tone]="tone(row.status)"
          />
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.manuscript.sender' | transloco }}</dt>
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
            @if (row.handledAt) {
              <dd class="mb-0 fs-sm opacity-70">
                {{ 'admin.manuscript.handledAt' | transloco }}: {{ moment(row.handledAt) }}
              </dd>
            }
          </div>
        </dl>
        @if (row.summary) {
          <div class="panel panel-round border border-line p-4 mb-3">
            <p class="eyebrow mb-1">{{ 'admin.manuscript.summary' | transloco }}</p>
            <p class="mb-0 measure">{{ row.summary }}</p>
          </div>
        }
        @if (row.note) {
          <div class="panel panel-round border border-line p-4">
            <p class="eyebrow mb-1">{{ 'admin.manuscript.note' | transloco }}</p>
            <p class="mb-0 measure">{{ row.note }}</p>
          </div>
        }
        @if (row.fileId !== null) {
          <button
            modalFooter
            type="button"
            class="btn btn-secondary btn-sm"
            (click)="download(row.fileId)"
          >
            <soz-icon [name]="'download'" [size]="16" />
            {{ 'admin.manuscript.download' | transloco }}
          </button>
        }
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- The decision, on one sheet: what it becomes, a word about it, and the project it opens. -->
    @if (deciding(); as row) {
      <soz-modal
        [title]="'admin.manuscript.decision' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="deciding.set(null)"
      >
        <form id="decision-form" (ngSubmit)="decide(row)">
          <p class="mb-3 fw-semibold">{{ row.title }}</p>
          <div class="mb-3">
            <label class="form-label fs-sm fw-medium" for="decision-status">
              {{ 'admin.manuscript.decision' | transloco }}
            </label>
            <select id="decision-status" name="status" class="form-select" [(ngModel)]="decision">
              <option value="">{{ 'admin.filter.none' | transloco }}</option>
              @for (value of decisionOptions; track value) {
                <option [value]="value">{{ 'manuscriptStatus.' + value | transloco }}</option>
              }
            </select>
          </div>
          <div class="mb-3">
            <label class="form-label fs-sm fw-medium" for="decision-note">
              {{ 'admin.manuscript.note' | transloco }}
            </label>
            <textarea
              id="decision-note"
              name="note"
              rows="3"
              class="form-control"
              [(ngModel)]="note"
            ></textarea>
          </div>
          <div class="form-check mb-3">
            <input
              id="decision-project"
              name="openProject"
              type="checkbox"
              class="form-check-input"
              [(ngModel)]="openProject"
            />
            <label class="form-check-label" for="decision-project">
              <span class="fw-medium">{{ 'admin.manuscript.openProject' | transloco }}</span>
              <span class="d-block fs-sm opacity-80">
                {{ 'admin.manuscript.openProject.text' | transloco }}
              </span>
            </label>
          </div>
          @if (openProject) {
            <div class="mb-0">
              <label class="form-label fs-sm fw-medium" for="decision-author">
                {{ 'admin.project.author' | transloco }}
              </label>
              <select id="decision-author" name="authorId" class="form-select" [(ngModel)]="authorId">
                <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
                @for (author of authors.data() ?? []; track author.id) {
                  <option [ngValue]="author.id">{{ author.name }}</option>
                }
              </select>
            </div>
          }
        </form>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="deciding.set(null)">
          {{ 'action.cancel' | transloco }}
        </button>
        <button
          modalFooter
          type="submit"
          form="decision-form"
          class="btn btn-primary btn-sm"
          [disabled]="busy() || decision === ''"
        >
          {{ 'action.save' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as row) {
      <soz-admin-confirm
        [title]="'admin.manuscript.delete' | transloco"
        [text]="'admin.manuscript.delete.text' | transloco: { title: row.title }"
        [confirmLabel]="'admin.manuscript.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(row)"
      />
    }
  `,
})
export class AdminManuscriptsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly save = fileSaver();

  protected readonly decisionOptions = ['IN_REVIEW', 'ACCEPTED', 'DECLINED'];
  protected readonly status = signal('');
  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly rows = signal<readonly ManuscriptRow[]>([]);
  protected readonly shown = signal<ManuscriptRow | null>(null);
  protected readonly deciding = signal<ManuscriptRow | null>(null);
  protected readonly asked = signal<ManuscriptRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected decision = '';
  protected note = '';
  protected openProject = false;
  protected authorId: string | null = null;

  protected readonly authors = load(() => this.api.authors());
  /** Every manuscript at once, so the tiles can count them and the filter stays in the browser. */
  protected readonly result = load(() => this.api.manuscripts(null));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    const tiles: AdminTile[] = [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: STATUS_ICONS[''],
        tone: 'primary',
      },
    ];
    for (const status of STATUSES) {
      tiles.push({
        key: status,
        label: this.transloco.translate('manuscriptStatus.' + status),
        count: rows.filter((row) => row.status === status).length,
        icon: STATUS_ICONS[status] ?? 'list',
        tone: this.tileTone(status),
      });
    }
    return tiles;
  });

  protected readonly shownRows = computed<readonly ManuscriptRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.title.toLowerCase().includes(needle) ||
        row.name.toLowerCase().includes(needle) ||
        row.email.toLowerCase().includes(needle);
      return matches && (this.status() === '' || row.status === this.status());
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.status.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.shownRows());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.manuscripts'),
        path: '/admin/manuscripts',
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
    this.status.set('');
    this.list.reset();
  }

  protected tone(status: string): StatusTone {
    return manuscriptTone(status);
  }

  private tileTone(status: string): string {
    switch (manuscriptTone(status)) {
      case 'done':
        return 'ok';
      case 'progress':
        return 'info';
      case 'attention':
        return 'bad';
      default:
        return 'wait';
    }
  }

  protected initials(row: ManuscriptRow): string {
    return initialsOf(row.name, row.email);
  }

  protected decideOn(row: ManuscriptRow): void {
    this.problem.set(null);
    this.decision = '';
    this.note = '';
    this.openProject = false;
    this.authorId = null;
    this.deciding.set(row);
  }

  protected decide(row: ManuscriptRow): void {
    if (this.decision === '' || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const note = this.note.trim();
    this.api
      .decideManuscript(row.id, {
        status: this.decision,
        note: note === '' ? null : note,
        createProject: this.openProject,
        authorId: this.authorId,
      })
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.busy.set(false);
          this.deciding.set(null);
          this.toasts.show(this.transloco.translate('admin.saved'));
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.busy.set(false);
        },
      });
  }

  /** Only a declined manuscript is cleared away; the API checks that again. */
  protected remove(row: ManuscriptRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteManuscript(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.manuscript.removed'), 'done');
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected download(fileId: string): void {
    this.api.downloadFile(fileId).subscribe({
      next: (blob) => this.save(blob, `manuscript-${fileId}`),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
