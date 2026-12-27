import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminDocumentRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { fileSaver } from '../core/download';
import { formatDate } from '../core/i18n/format';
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
  listPage,
} from './admin-ui';

const KINDS = ['CONTRACT', 'INVOICE', 'PROOF', 'COVER', 'REPORT', 'OTHER'];

/** Every document staff keeps, and whether the writer can see it in the portal. */
@Component({
  selector: 'soz-admin-documents-page',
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
    <soz-admin-header [title]="'admin.nav.documents' | transloco" (refresh)="refresh()">
      <button type="button" class="btn btn-primary btn-sm" (click)="startAdd()">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.document.add' | transloco }}
      </button>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.document.table' | transloco">
      <soz-admin-size
        [fieldId]="'document-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'document-search'"
          [placeholder]="'admin.document.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <label class="visually-hidden" for="document-kind">{{ 'admin.document.kind' | transloco }}</label>
        <select
          id="document-kind"
          name="kind"
          class="form-select form-select-sm w-auto"
          [(ngModel)]="kindDraft"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (kind of kinds; track kind) {
            <option [value]="kind">{{ 'documentKind.' + kind | transloco }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || kind() !== '' || filter() !== '') {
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
    } @else if (shownRows(); as documents) {
      @if (documents.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.document.empty.title' | transloco"
          [description]="'admin.document.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.documents' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.document.title' | transloco }}</th>
                <th scope="col">{{ 'admin.document.belongsTo' | transloco }}</th>
                <th scope="col">{{ 'admin.document.kind' | transloco }}</th>
                <th scope="col">{{ 'admin.document.visible' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <span class="d-block fw-semibold">{{ row.title }}</span>
                    <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ row.fileName }}</span>
                  </td>
                  <td>
                    <span class="d-block">{{ row.projectTitle ?? row.authorName ?? '—' }}</span>
                    <span class="d-block fs-sm opacity-70">{{ date(row.createdAt) }}</span>
                  </td>
                  <td class="fs-sm">{{ 'documentKind.' + row.kind | transloco }}</td>
                  <td>
                    @if (editing() === row.id) {
                      <label class="visually-hidden" [for]="'row-visible-' + row.id">
                        {{ 'admin.document.visible' | transloco }}
                      </label>
                      <select
                        [id]="'row-visible-' + row.id"
                        class="form-select form-select-sm"
                        [ngModel]="draft() ? 'true' : 'false'"
                        [ngModelOptions]="{ standalone: true }"
                        (ngModelChange)="draft.set($event === 'true')"
                      >
                        <option value="true">{{ 'admin.yes' | transloco }}</option>
                        <option value="false">{{ 'admin.no' | transloco }}</option>
                      </select>
                    } @else {
                      <soz-status
                        [label]="(row.visibleToAuthor ? 'admin.yes' : 'admin.no') | transloco"
                        [tone]="row.visibleToAuthor ? 'done' : 'neutral'"
                      />
                    }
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
                          (click)="saveVisible(row)"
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
                          [attr.aria-label]="'admin.document.details' | transloco"
                          [title]="'admin.document.details' | transloco"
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
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          [disabled]="row.kind === 'CONTRACT' || busy()"
                          [attr.aria-label]="'admin.document.delete' | transloco"
                          [title]="'admin.document.delete' | transloco"
                          (click)="asked.set(row)"
                        >
                          <soz-icon [name]="'delete'" [size]="20" />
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

    @if (shown(); as row) {
      <soz-modal
        [title]="'admin.document.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.document.title' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold">{{ row.title }}</span>
            <span class="d-block fs-sm opacity-70" dir="ltr">{{ row.fileName }}</span>
          </span>
          <soz-status
            [label]="(row.visibleToAuthor ? 'admin.yes' : 'admin.no') | transloco"
            [tone]="row.visibleToAuthor ? 'done' : 'neutral'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.document.belongsTo' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ row.projectTitle ?? row.authorName ?? '—' }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.document.kind' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'documentKind.' + row.kind | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.date' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(row.createdAt) }}</dd>
          </div>
        </dl>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="download(row)">
          <soz-icon [name]="'download'" [size]="16" />
          {{ 'admin.document.download' | transloco }}
        </button>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- A paper is added on one sheet: where it belongs, what it is, and the file itself. -->
    @if (adding()) {
      <soz-modal
        [title]="'admin.document.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="adding.set(false)"
      >
        <form id="document-form" (ngSubmit)="add()">
          <div class="row g-3">
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="document-project">
                {{ 'admin.nav.projects' | transloco }}
              </label>
              <select
                id="document-project"
                name="projectId"
                class="form-select"
                [(ngModel)]="form.projectId"
              >
                <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
                @for (project of projects.data() ?? []; track project.id) {
                  <option [ngValue]="project.id">{{ project.title }}</option>
                }
              </select>
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="document-author">
                {{ 'admin.project.author' | transloco }}
              </label>
              <select
                id="document-author"
                name="authorId"
                class="form-select"
                [(ngModel)]="form.authorId"
              >
                <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
                @for (author of authors.data() ?? []; track author.id) {
                  <option [ngValue]="author.id">{{ author.name }}</option>
                }
              </select>
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="document-title">
                {{ 'admin.document.title' | transloco }}
              </label>
              <input id="document-title" name="title" class="form-control" [(ngModel)]="form.title" />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="document-kind-new">
                {{ 'admin.document.kind' | transloco }}
              </label>
              <select
                id="document-kind-new"
                name="kind"
                class="form-select"
                [(ngModel)]="form.kind"
              >
                @for (kind of kinds; track kind) {
                  <option [value]="kind">{{ 'documentKind.' + kind | transloco }}</option>
                }
              </select>
            </div>
            <div class="col-12">
              <label class="form-label fs-sm fw-medium" for="document-file">
                {{ 'admin.document.file' | transloco }}
              </label>
              <input
                id="document-file"
                name="file"
                type="file"
                class="form-control"
                (change)="pickFile($event)"
              />
              @if (fileId() !== null) {
                <p class="mt-1 mb-0 fs-sm opacity-70">{{ 'admin.document.fileChosen' | transloco }}</p>
              }
            </div>
            <div class="col-12">
              <div class="form-check">
                <input
                  id="document-visible"
                  name="visibleToAuthor"
                  type="checkbox"
                  class="form-check-input"
                  [(ngModel)]="form.visibleToAuthor"
                />
                <label class="form-check-label" for="document-visible">
                  {{ 'admin.document.share' | transloco }}
                </label>
              </div>
            </div>
          </div>
        </form>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="adding.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
        <button
          modalFooter
          type="submit"
          form="document-form"
          class="btn btn-primary btn-sm"
          [disabled]="busy() || fileId() === null || form.title.trim() === '' || !belongsSomewhere()"
        >
          {{ 'action.save' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as row) {
      <soz-admin-confirm
        [title]="'admin.document.delete' | transloco"
        [text]="'admin.document.delete.text' | transloco: { title: row.title }"
        [confirmLabel]="'admin.document.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(row)"
      />
    }
  `,
})
export class AdminDocumentsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly save = fileSaver();

  protected readonly kinds = KINDS;
  protected readonly rows = signal<readonly AdminDocumentRow[]>([]);
  protected readonly shown = signal<AdminDocumentRow | null>(null);
  protected readonly asked = signal<AdminDocumentRow | null>(null);
  protected readonly adding = signal(false);
  protected readonly editing = signal<number | null>(null);
  protected readonly draft = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected searchDraft = '';
  protected kindDraft = '';
  protected readonly search = signal('');
  protected readonly kind = signal('');
  /** '' for every paper, 'on' for the ones the writer sees, 'off' for the ones they do not. */
  protected readonly filter = signal('');

  protected readonly fileId = signal<number | null>(null);
  protected form = {
    projectId: null as number | null,
    authorId: null as number | null,
    title: '',
    kind: 'OTHER',
    visibleToAuthor: false,
  };

  protected readonly result = load(() => this.api.documents());
  protected readonly projects = load(() => this.api.projects(null));
  protected readonly authors = load(() => this.api.authors());

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'pages',
        tone: 'primary',
      },
      {
        key: 'on',
        label: this.transloco.translate('admin.document.sharedTile'),
        count: rows.filter((row) => row.visibleToAuthor).length,
        icon: 'eye',
        tone: 'ok',
      },
      {
        key: 'off',
        label: this.transloco.translate('admin.document.hiddenTile'),
        count: rows.filter((row) => !row.visibleToAuthor).length,
        icon: 'eye-off',
        tone: '',
      },
    ];
  });

  protected readonly shownRows = computed<readonly AdminDocumentRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.title.toLowerCase().includes(needle) ||
        row.fileName.toLowerCase().includes(needle) ||
        (row.projectTitle ?? '').toLowerCase().includes(needle) ||
        (row.authorName ?? '').toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'on' && row.visibleToAuthor) ||
        (this.filter() === 'off' && !row.visibleToAuthor);
      return matches && fits && (this.kind() === '' || row.kind === this.kind());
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
        title: this.transloco.translate('admin.nav.documents'),
        path: '/admin/documents',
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
    this.kind.set(this.kindDraft);
    this.list.reset();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.kindDraft = '';
    this.search.set('');
    this.kind.set('');
    this.filter.set('');
    this.list.reset();
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }

  protected edit(row: AdminDocumentRow): void {
    this.problem.set(null);
    this.draft.set(row.visibleToAuthor);
    this.editing.set(row.id);
  }

  protected saveVisible(row: AdminDocumentRow): void {
    if (this.busy()) {
      return;
    }
    if (this.draft() === row.visibleToAuthor) {
      this.editing.set(null);
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.setDocumentVisible(row.id, this.draft()).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.editing.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.editing.set(null);
      },
    });
  }

  protected startAdd(): void {
    this.problem.set(null);
    this.fileId.set(null);
    this.form = {
      projectId: null,
      authorId: null,
      title: '',
      kind: 'OTHER',
      visibleToAuthor: false,
    };
    this.adding.set(true);
  }

  /** A paper hangs on a project or on an author; the API refuses one that hangs on neither. */
  protected belongsSomewhere(): boolean {
    return this.form.projectId !== null || this.form.authorId !== null;
  }

  protected pickFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.uploadDocument(file).subscribe({
      next: (row) => {
        this.fileId.set(row.id);
        this.busy.set(false);
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  protected add(): void {
    const fileId = this.fileId();
    if (fileId === null || this.busy() || !this.belongsSomewhere()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api
      .addDocument({
        projectId: this.form.projectId,
        authorId: this.form.authorId,
        fileId,
        title: this.form.title.trim(),
        kind: this.form.kind,
        visibleToAuthor: this.form.visibleToAuthor,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.adding.set(false);
          this.toasts.show(this.transloco.translate('admin.saved'));
          this.refresh();
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.busy.set(false);
        },
      });
  }

  /** Any paper may go, except a contract; the API refuses that one again. */
  protected remove(row: AdminDocumentRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteDocument(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.document.removed'), 'done');
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected download(row: AdminDocumentRow): void {
    this.api.downloadFile(row.fileId).subscribe({
      next: (blob) => this.save(blob, row.fileName),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }
}
