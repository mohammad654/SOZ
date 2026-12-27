import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminProjectDetail } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { DetailScreen, writeDetail } from '../core/write';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { IconComponent } from '../ui/icon';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { PHASES } from '../writer/phases';
import { AdminBarComponent, AdminHeaderComponent } from './admin-ui';

/**
 * One project: the phase track, the move to the next phase, the notes, and the documents the
 * writer may see. Printing before approval needs the owner and a reason, and that is logged (§10).
 */
@Component({
  selector: 'soz-admin-project-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    IconComponent,
    LoadingComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminBarComponent,
  ],
  template: `
    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (detail(); as detail) {
      <soz-admin-header [title]="detail.project.title" (refresh)="result.reload()">
        <button type="button" class="btn btn-secondary btn-sm" (click)="back()">
          {{ 'action.back' | transloco }}
        </button>
      </soz-admin-header>
      <p class="mt-3 opacity-80">
        {{ detail.project.authorName }} · {{ 'language.' + detail.project.language | transloco }}
      </p>

      @if (problem()) {
        <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      <ol class="mt-8 d-flex flex-wrap gap-2 list-unstyled">
        @for (value of phases; track value) {
          <li>
            <span [class]="value === detail.project.phase ? 'pill pill-ok' : 'pill'">
              {{ 'phase.' + value | transloco }}
            </span>
          </li>
        }
      </ol>

      @if (detail.project.waitingForApproval) {
        <p class="mt-6 border border-line px-3 py-2">{{ 'admin.project.waitingAuthor' | transloco }}</p>
      }
      @if (detail.approvedAt) {
        <p class="mt-6">
          {{ 'admin.project.approvedAt' | transloco }}: {{ moment(detail.approvedAt) }}
        </p>
      }
      @if (detail.changesAskedAt) {
        <p class="mt-2">
          {{ 'admin.project.changesAskedAt' | transloco }}: {{ moment(detail.changesAskedAt) }}
        </p>
      }

      <form
        class="mt-8 panel panel-round border border-line p-4 d-flex flex-column gap-4"
        (ngSubmit)="move()"
      >
        <h2 class="fs-lg">{{ 'admin.project.move' | transloco }}</h2>
        <label class="d-flex mw-sm flex-column gap-1">
          <span class="form-label mb-0">{{ 'admin.project.newPhase' | transloco }}</span>
          <select name="phase" [(ngModel)]="phase" class="form-select">
            <option value="">{{ 'admin.filter.none' | transloco }}</option>
            @for (value of phases; track value) {
              <option [value]="value">{{ 'phase.' + value | transloco }}</option>
            }
          </select>
        </label>
        <label class="d-flex flex-column gap-1">
          <span class="form-label mb-0">{{ 'admin.project.noteToAuthor' | transloco }}</span>
          <textarea name="note" rows="3" [(ngModel)]="note" class="form-control"></textarea>
        </label>
        <label class="d-flex flex-column gap-1">
          <span class="form-label mb-0">{{ 'admin.project.internalNote' | transloco }}</span>
          <textarea
            name="internalNote"
            rows="2"
            [(ngModel)]="internalNote"
            class="form-control"
          ></textarea>
        </label>

        @if (session.isOwner()) {
          <label class="d-flex align-items-start gap-3">
            <input name="override" type="checkbox" [(ngModel)]="override" class="form-check-input mt-1" />
            <span>
              <span class="fw-medium">{{ 'admin.project.override' | transloco }}</span>
              <span class="d-block fs-sm opacity-80">{{ 'admin.project.override.text' | transloco }}</span>
            </span>
          </label>
          @if (override) {
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.project.overrideReason' | transloco }}</span>
              <input
                name="overrideReason"
                [(ngModel)]="overrideReason"
                class="form-control"
              />
            </label>
          }
        }

        <div>
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            [disabled]="busy() || phase === ''"
          >{{ 'admin.project.move.do' | transloco }}</button>
        </div>
      </form>

      <form
        class="mt-8 panel panel-round border border-line p-4 d-flex flex-column gap-4"
        (ngSubmit)="addNote()"
      >
        <h2 class="fs-lg">{{ 'admin.project.notes' | transloco }}</h2>
        <label class="d-flex flex-column gap-1">
          <span class="form-label mb-0">{{ 'admin.project.noteToAuthor' | transloco }}</span>
          <textarea
            name="newNote"
            rows="3"
            [(ngModel)]="newNote"
            class="form-control"
          ></textarea>
        </label>
        <label class="d-flex flex-column gap-1">
          <span class="form-label mb-0">{{ 'admin.project.internalNote' | transloco }}</span>
          <textarea
            name="newInternalNote"
            rows="2"
            [(ngModel)]="newInternalNote"
            class="form-control"
          ></textarea>
        </label>
        <div>
          <button
            type="submit"
            class="btn btn-secondary btn-sm"
            [disabled]="busy() || (newNote.trim() === '' && newInternalNote.trim() === '')"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>

      <soz-admin-bar [title]="'admin.project.history' | transloco" />
      <ol class="mt-4 d-flex flex-column gap-4 list-unstyled">
        @for (event of detail.history; track event.id) {
          <li class="border-start border-2 border-line ps-4">
            <p class="fs-sm opacity-70">{{ moment(event.createdAt) }} · {{ event.by ?? '–' }}</p>
            <p class="fw-medium">
              {{ 'projectEvent.' + event.kind | transloco }}
              @if (event.toPhase) {
                <span> · {{ 'phase.' + event.toPhase | transloco }}</span>
              }
            </p>
            @if (event.note) {
              <p class="mt-1 mw-prose">{{ event.note }}</p>
            }
            @if (event.internalNote) {
              <p class="mt-1 mw-prose fs-sm opacity-80">{{ event.internalNote }}</p>
            }
          </li>
        }
      </ol>

      <soz-admin-bar [title]="'admin.nav.documents' | transloco" />
      <div class="table-card mt-4">
        <table class="soz-table w-100">
        <caption class="visually-hidden">{{ 'admin.nav.documents' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.document.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.kind' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.visible' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (document of detail.documents; track document.id) {
            <tr>
              <td>
                {{ document.title }}
                <span class="d-block fs-sm opacity-70" dir="ltr">{{ document.fileName }}</span>
              </td>
              <td>{{ 'documentKind.' + document.kind | transloco }}</td>
              <td>{{ (document.visibleToAuthor ? 'admin.yes' : 'admin.no') | transloco }}</td>
              <td>
                <span class="d-flex align-items-center justify-content-end gap-1">
                  <button
                    type="button"
                    class="btn-icon btn-icon-primary"
                    [disabled]="busy()"
                    [attr.aria-label]="
                      (document.visibleToAuthor ? 'admin.document.hide' : 'admin.document.share')
                        | transloco
                    "
                    [title]="
                      (document.visibleToAuthor ? 'admin.document.hide' : 'admin.document.share')
                        | transloco
                    "
                    (click)="toggleVisible(document.id, !document.visibleToAuthor)"
                  >
                    <soz-icon [name]="document.visibleToAuthor ? 'eye-off' : 'eye'" [size]="20" />
                  </button>
                </span>
              </td>
            </tr>
          }
        </tbody>
        </table>
      </div>

      <form class="mt-8 d-flex flex-column gap-4" (ngSubmit)="addDocument()">
        <h2 class="fs-lg">{{ 'admin.document.add' | transloco }}</h2>
        <div class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-2">
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.document.title' | transloco }}</span>
            <input
              name="documentTitle"
              [(ngModel)]="documentTitle"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.document.kind' | transloco }}</span>
            <select
              name="documentKind"
              [(ngModel)]="documentKind"
              class="form-select"
            >
              @for (kind of kinds; track kind) {
                <option [value]="kind">{{ 'documentKind.' + kind | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.document.file' | transloco }}</span>
            <input type="file" (change)="pickFile($event)" class="form-control" />
          </label>
          <label class="d-flex align-items-center gap-3 mt-md-7">
            <input
              name="documentVisible"
              type="checkbox"
              [(ngModel)]="documentVisible"
              class="form-check-input"
            />
            <span class="fw-medium">{{ 'admin.document.visible' | transloco }}</span>
          </label>
        </div>
        <div>
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            [disabled]="busy() || fileId() === null || documentTitle.trim() === ''"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>
    }
  `,
})
export class AdminProjectDetailPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly phases = PHASES;
  protected readonly kinds = ['CONTRACT', 'INVOICE', 'PROOF', 'COVER', 'REPORT', 'OTHER'];

  private readonly projectId = signal<number | null>(null);
  private readonly changed = signal<AdminProjectDetail | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const id = Number(params.get('id'));
        this.projectId.set(id);
        this.changed.set(null);
        return this.api.project(id);
      }),
    ),
  );

  protected readonly detail = computed(() => this.changed() ?? this.result.data());
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** Everything one write touches, in one place (see {@link writeDetail}). */
  private readonly screen: DetailScreen<AdminProjectDetail> = {
    busy: this.busy,
    problem: this.problem,
    changed: this.changed,
    saved: () => this.toasts.show(this.transloco.translate('admin.saved')),
  };
  protected readonly fileId = signal<number | null>(null);

  protected phase = '';
  protected note = '';
  protected internalNote = '';
  protected override = false;
  protected overrideReason = '';
  protected newNote = '';
  protected newInternalNote = '';
  protected documentTitle = '';
  protected documentKind = 'PROOF';
  protected documentVisible = false;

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

  protected move(): void {
    const id = this.projectId();
    if (id === null || this.phase === '') {
      return;
    }
    this.run(
      this.api.movePhase(id, {
        phase: this.phase,
        note: this.text(this.note),
        internalNote: this.text(this.internalNote),
        override: this.override,
        overrideReason: this.text(this.overrideReason),
      }),
      () => {
        this.phase = '';
        this.note = '';
        this.internalNote = '';
        this.override = false;
        this.overrideReason = '';
      },
    );
  }

  protected addNote(): void {
    const id = this.projectId();
    if (id === null) {
      return;
    }
    this.run(
      this.api.addProjectNote(id, {
        note: this.text(this.newNote),
        internalNote: this.text(this.newInternalNote),
      }),
      () => {
        this.newNote = '';
        this.newInternalNote = '';
      },
    );
  }

  protected pickFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.uploadDocument(file).subscribe({
      next: (uploaded) => {
        this.fileId.set(uploaded.id);
        this.busy.set(false);
        this.toasts.show(this.transloco.translate('admin.file.uploaded'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  protected addDocument(): void {
    const id = this.projectId();
    const fileId = this.fileId();
    if (id === null || fileId === null || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api
      .addDocument({
        projectId: id,
        authorId: null,
        fileId,
        title: this.documentTitle.trim(),
        kind: this.documentKind,
        visibleToAuthor: this.documentVisible,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.fileId.set(null);
          this.documentTitle = '';
          this.documentVisible = false;
          this.result.reload();
          this.toasts.show(this.transloco.translate('admin.saved'));
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.busy.set(false);
        },
      });
  }

  protected toggleVisible(id: number, visible: boolean): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.setDocumentVisible(id, visible).subscribe({
      next: () => {
        this.busy.set(false);
        this.result.reload();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  private run(call: Observable<AdminProjectDetail>, after: () => void): void {
    writeDetail(call, this.screen, after);
  }

  private text(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'projects']);
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
