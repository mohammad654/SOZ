import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminProjectDetail } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { PHASES } from '../writer/phases';

/**
 * One project: the phase track, the move to the next phase, the notes, and the documents the
 * writer may see. Printing before approval needs the owner and a reason, and that is logged (§10).
 */
@Component({
  selector: 'soz-admin-project-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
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
      <h1>{{ detail.project.title }}</h1>
      <p class="mt-2">
        {{ detail.project.authorName }} · {{ 'language.' + detail.project.language | transloco }}
      </p>

      @if (problem()) {
        <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      <ol class="mt-8 flex flex-wrap gap-2">
        @for (value of phases; track value) {
          <li
            class="border px-3 py-1.5 text-sm"
            [class.border-ink]="value === detail.project.phase"
            [class.border-line]="value !== detail.project.phase"
            [class.font-bold]="value === detail.project.phase"
          >{{ 'phase.' + value | transloco }}</li>
        }
      </ol>

      @if (detail.project.waitingForApproval) {
        <p class="mt-6 border border-ink px-3 py-2">{{ 'admin.project.waitingAuthor' | transloco }}</p>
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

      <form class="mt-10 flex flex-col gap-5 border-t border-line pt-8" (ngSubmit)="move()">
        <h2>{{ 'admin.project.move' | transloco }}</h2>
        <label class="flex max-w-sm flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.newPhase' | transloco }}</span>
          <select name="phase" [(ngModel)]="phase" class="min-h-[44px] border border-line px-3 py-2">
            <option value="">{{ 'admin.filter.none' | transloco }}</option>
            @for (value of phases; track value) {
              <option [value]="value">{{ 'phase.' + value | transloco }}</option>
            }
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.noteToAuthor' | transloco }}</span>
          <textarea name="note" rows="3" [(ngModel)]="note" class="border border-line px-3 py-2"></textarea>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.internalNote' | transloco }}</span>
          <textarea
            name="internalNote"
            rows="2"
            [(ngModel)]="internalNote"
            class="border border-line px-3 py-2"
          ></textarea>
        </label>

        @if (session.isOwner()) {
          <label class="flex items-start gap-3">
            <input name="override" type="checkbox" [(ngModel)]="override" class="mt-1 size-5" />
            <span>
              <span class="font-medium">{{ 'admin.project.override' | transloco }}</span>
              <span class="block text-sm opacity-80">{{ 'admin.project.override.text' | transloco }}</span>
            </span>
          </label>
          @if (override) {
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'admin.project.overrideReason' | transloco }}</span>
              <input
                name="overrideReason"
                [(ngModel)]="overrideReason"
                class="min-h-[44px] border border-line px-3 py-2"
              />
            </label>
          }
        }

        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
            [disabled]="busy() || phase === ''"
          >{{ 'admin.project.move.do' | transloco }}</button>
        </div>
      </form>

      <form class="mt-10 flex flex-col gap-5 border-t border-line pt-8" (ngSubmit)="addNote()">
        <h2>{{ 'admin.project.notes' | transloco }}</h2>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.noteToAuthor' | transloco }}</span>
          <textarea
            name="newNote"
            rows="3"
            [(ngModel)]="newNote"
            class="border border-line px-3 py-2"
          ></textarea>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.internalNote' | transloco }}</span>
          <textarea
            name="newInternalNote"
            rows="2"
            [(ngModel)]="newInternalNote"
            class="border border-line px-3 py-2"
          ></textarea>
        </label>
        <div>
          <button
            type="submit"
            class="min-h-[44px] border border-ink px-5 py-2"
            [disabled]="busy() || (newNote.trim() === '' && newInternalNote.trim() === '')"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>

      <h2 class="mt-12">{{ 'admin.project.history' | transloco }}</h2>
      <ol class="mt-4 flex flex-col gap-4">
        @for (event of detail.history; track event.id) {
          <li class="border-s-2 border-line ps-4">
            <p class="text-sm opacity-70">{{ moment(event.createdAt) }} · {{ event.by ?? '–' }}</p>
            <p class="font-medium">
              {{ 'projectEvent.' + event.kind | transloco }}
              @if (event.toPhase) {
                <span> · {{ 'phase.' + event.toPhase | transloco }}</span>
              }
            </p>
            @if (event.note) {
              <p class="mt-1 max-w-prose">{{ event.note }}</p>
            }
            @if (event.internalNote) {
              <p class="mt-1 max-w-prose text-sm opacity-80">{{ event.internalNote }}</p>
            }
          </li>
        }
      </ol>

      <h2 class="mt-12">{{ 'admin.nav.documents' | transloco }}</h2>
      <table class="soz-table mt-4 w-full">
        <caption class="sr-only">{{ 'admin.nav.documents' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.document.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.kind' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.visible' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (document of detail.documents; track document.id) {
            <tr>
              <td>
                {{ document.title }}
                <span class="block text-sm opacity-70" dir="ltr">{{ document.fileName }}</span>
              </td>
              <td>{{ 'documentKind.' + document.kind | transloco }}</td>
              <td>{{ (document.visibleToAuthor ? 'admin.yes' : 'admin.no') | transloco }}</td>
              <td class="text-end">
                <button
                  type="button"
                  class="min-h-[44px] underline"
                  [disabled]="busy()"
                  (click)="toggleVisible(document.id, !document.visibleToAuthor)"
                >
                  {{
                    (document.visibleToAuthor ? 'admin.document.hide' : 'admin.document.share')
                      | transloco
                  }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-8 flex flex-col gap-5 border-t border-line pt-8" (ngSubmit)="addDocument()">
        <h2>{{ 'admin.document.add' | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.document.title' | transloco }}</span>
            <input
              name="documentTitle"
              [(ngModel)]="documentTitle"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.document.kind' | transloco }}</span>
            <select
              name="documentKind"
              [(ngModel)]="documentKind"
              class="min-h-[44px] border border-line px-3 py-2"
            >
              @for (kind of kinds; track kind) {
                <option [value]="kind">{{ 'documentKind.' + kind | transloco }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.document.file' | transloco }}</span>
            <input type="file" (change)="pickFile($event)" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex items-center gap-3 md:mt-7">
            <input
              name="documentVisible"
              type="checkbox"
              [(ngModel)]="documentVisible"
              class="size-5"
            />
            <span class="font-medium">{{ 'admin.document.visible' | transloco }}</span>
          </label>
        </div>
        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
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
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    call.subscribe({
      next: (detail) => {
        this.changed.set(detail);
        this.busy.set(false);
        after();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  private text(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
