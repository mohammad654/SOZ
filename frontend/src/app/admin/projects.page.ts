import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminProjectRow, ProjectForm } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { LANGUAGES } from '../core/i18n/languages';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { PHASES } from '../writer/phases';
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

/** The sign on each phase tile, so the phase is never read from colour alone (§7). */
const PHASE_ICONS: Readonly<Record<string, IconName>> = {
  '': 'list',
  INTAKE: 'pages',
  EDITING: 'edit',
  DESIGN: 'grid',
  AUTHOR_APPROVAL: 'clock',
  PRINTING: 'package',
  PUBLICATION: 'check-circle-fill',
};

/** The tone a phase reads in: waiting at the start, under way, and done at the end. */
export function phaseTone(phase: string): StatusTone {
  switch (phase) {
    case 'PUBLICATION':
      return 'done';
    case 'AUTHOR_APPROVAL':
      return 'wait';
    case 'INTAKE':
      return 'neutral';
    default:
      return 'progress';
  }
}

const EMPTY_FORM: ProjectForm = {
  authorId: '',
  bookId: null,
  title: '',
  language: 'nl',
  expectedPublication: null,
  internalNote: null,
};

/** Every publishing project, with the phase it sits in and who is waiting for whom (§10). */
@Component({
  selector: 'soz-admin-projects-page',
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
    AdminConfirmComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.projects' | transloco" (refresh)="refresh()">
      <button type="button" class="btn btn-primary btn-sm" (click)="open.set(true)">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.project.add' | transloco }}
      </button>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="phase()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.project.table' | transloco">
      <soz-admin-size
        [fieldId]="'project-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'project-search'"
          [placeholder]="'admin.project.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || phase() !== '') {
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
    } @else if (rows(); as projects) {
      @if (projects.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.project.empty.title' | transloco"
          [description]="'admin.project.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.projects' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.project.title' | transloco }}</th>
                <th scope="col">{{ 'admin.project.author' | transloco }}</th>
                <th scope="col">{{ 'admin.project.phase' | transloco }}</th>
                <th scope="col">{{ 'admin.project.waiting' | transloco }}</th>
                <th scope="col">{{ 'admin.project.expected' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'projects', row.id]"
                      class="link fw-semibold"
                    >{{ row.title }}</a>
                  </td>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(row.authorName) }}</span>
                      <span class="min-w-0 text-truncate">{{ row.authorName }}</span>
                    </span>
                  </td>
                  <td>
                    <soz-status [label]="'phase.' + row.phase | transloco" [tone]="tone(row.phase)" />
                    <span class="d-block mt-1 fs-sm opacity-70">{{ date(row.phaseChangedAt) }}</span>
                  </td>
                  <td class="fs-sm">
                    {{
                      (row.waitingForApproval
                        ? 'admin.project.waitingAuthor'
                        : row.approved
                          ? 'admin.project.approved'
                          : 'admin.no'
                      ) | transloco
                    }}
                  </td>
                  <td class="text-nowrap">
                    {{ row.expectedPublication ? date(row.expectedPublication) : '—' }}
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.project.details' | transloco"
                        [title]="'admin.project.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <a
                        class="btn-icon btn-icon-primary"
                        [routerLink]="['/', language.code(), 'admin', 'projects', row.id]"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </a>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="!canDelete(row) || busy()"
                        [attr.aria-label]="'admin.project.delete' | transloco"
                        [title]="'admin.project.delete' | transloco"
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

    @if (shown(); as project) {
      <soz-modal
        [title]="'admin.project.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.project.title' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold">{{ project.title }}</span>
          </span>
          <soz-status [label]="'phase.' + project.phase | transloco" [tone]="tone(project.phase)" />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.project.author' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ project.authorName }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.language' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'language.' + project.language | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.project.waiting' | transloco }}</dt>
            <dd class="mb-0 fs-lg">
              {{
                (project.waitingForApproval
                  ? 'admin.project.waitingAuthor'
                  : project.approved
                    ? 'admin.project.approved'
                    : 'admin.no'
                ) | transloco
              }}
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.project.expected' | transloco }}</dt>
            <dd class="mb-0 fs-lg">
              {{ project.expectedPublication ? date(project.expectedPublication) : '—' }}
            </dd>
          </div>
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'projects', project.id]"
          (click)="shown.set(null)"
        >{{ 'admin.project.openFull' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- A project opens on one sheet: a title, a name, a language and a date. -->
    @if (open()) {
      <soz-modal
        [title]="'admin.project.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="open.set(false)"
      >
        <form id="project-form" (ngSubmit)="create()">
          <div class="row g-3">
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="project-title">
                {{ 'admin.project.title' | transloco }}
              </label>
              <input id="project-title" name="title" class="form-control" [(ngModel)]="form.title" />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="project-author">
                {{ 'admin.project.author' | transloco }}
              </label>
              <select
                id="project-author"
                name="authorId"
                class="form-select"
                [(ngModel)]="form.authorId"
              >
                <option [ngValue]="0">{{ 'admin.filter.none' | transloco }}</option>
                @for (author of authors.data() ?? []; track author.id) {
                  <option [ngValue]="author.id">{{ author.name }}</option>
                }
              </select>
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="project-language">
                {{ 'admin.book.language' | transloco }}
              </label>
              <select
                id="project-language"
                name="language"
                class="form-select"
                [(ngModel)]="form.language"
              >
                @for (code of codes; track code) {
                  <option [value]="code">{{ 'language.' + code | transloco }}</option>
                }
              </select>
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="project-expected">
                {{ 'admin.project.expected' | transloco }}
              </label>
              <input
                id="project-expected"
                name="expectedPublication"
                type="date"
                class="form-control"
                [(ngModel)]="form.expectedPublication"
              />
            </div>
            <div class="col-12">
              <label class="form-label fs-sm fw-medium" for="project-note">
                {{ 'admin.project.internalNote' | transloco }}
              </label>
              <textarea
                id="project-note"
                name="internalNote"
                rows="3"
                class="form-control"
                [(ngModel)]="form.internalNote"
              ></textarea>
            </div>
          </div>
        </form>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="open.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
        <button
          modalFooter
          type="submit"
          form="project-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving() || form.authorId === '' || form.title.trim() === ''"
        >
          {{ 'action.save' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as project) {
      <soz-admin-confirm
        [title]="'admin.project.delete' | transloco"
        [text]="'admin.project.delete.text' | transloco: { title: project.title }"
        [confirmLabel]="'admin.project.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(project)"
      />
    }
  `,
})
export class AdminProjectsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly session = inject(SessionService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly codes = LANGUAGES.map((item) => item.code);
  /** The phase the tiles filter on, the search, and the sheets that may stand open. */
  protected readonly phase = signal('');
  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly shown = signal<AdminProjectRow | null>(null);
  protected readonly asked = signal<AdminProjectRow | null>(null);
  protected readonly open = signal(false);
  protected readonly saving = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly authors = load(() => this.api.authors());
  /** Every project at once, so the tiles can count them and the filter stays in the browser. */
  protected readonly result = load(() => this.api.projects(null));

  protected form: ProjectForm = { ...EMPTY_FORM };

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.result.data() ?? [];
    const tiles: AdminTile[] = [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: PHASE_ICONS[''],
        tone: 'primary',
      },
    ];
    for (const phase of PHASES) {
      tiles.push({
        key: phase,
        label: this.transloco.translate('phase.' + phase),
        count: rows.filter((row) => row.phase === phase).length,
        icon: PHASE_ICONS[phase] ?? 'list',
        tone: this.tileTone(phase),
      });
    }
    return tiles;
  });

  protected readonly rows = computed<readonly AdminProjectRow[]>(() => {
    const needle = this.search().toLowerCase();
    return (this.result.data() ?? []).filter((row) => {
      const matches =
        needle === '' ||
        row.title.toLowerCase().includes(needle) ||
        row.authorName.toLowerCase().includes(needle);
      return matches && (this.phase() === '' || row.phase === this.phase());
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.phase.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.rows());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.projects'),
        path: '/admin/projects',
        noindex: true,
      },
      this.language.code(),
    );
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
    this.phase.set('');
    this.list.reset();
  }

  protected tone(phase: string): StatusTone {
    return phaseTone(phase);
  }

  private tileTone(phase: string): string {
    switch (phaseTone(phase)) {
      case 'done':
        return 'ok';
      case 'progress':
        return 'info';
      case 'wait':
        return 'wait';
      default:
        return '';
    }
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }

  protected create(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.createProject(this.form).subscribe({
      next: () => {
        this.saving.set(false);
        this.form = { ...EMPTY_FORM };
        this.open.set(false);
        this.result.reload();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  /**
   * A project goes only while it is still at the intake and the owner asks for it. The API
   * checks the documents and the costs again before anything is removed.
   */
  protected canDelete(project: AdminProjectRow): boolean {
    return this.session.isOwner() && project.phase === 'INTAKE';
  }

  protected remove(project: AdminProjectRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteProject(project.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.project.removed'), 'done');
        this.refresh();
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }
}
