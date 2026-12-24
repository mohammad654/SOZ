import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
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
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** Manuscripts that came in: read, decide, and if accepted open a project straight away (§10). */
@Component({
  selector: 'soz-admin-manuscripts-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'admin.nav.manuscripts' | transloco }}</h1>

    <label class="mt-6 flex max-w-xs flex-col gap-1.5">
      <span class="text-sm font-medium">{{ 'admin.manuscript.status' | transloco }}</span>
      <select
        name="status"
        [ngModel]="status()"
        (ngModelChange)="setStatus($event)"
        class="min-h-[44px] border border-line px-3 py-2"
      >
        <option value="">{{ 'admin.filter.all' | transloco }}</option>
        @for (value of statuses; track value) {
          <option [value]="value">{{ 'manuscriptStatus.' + value | transloco }}</option>
        }
      </select>
    </label>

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
    } @else if (rows().length === 0) {
      <soz-empty-state
        class="mt-8 block"
        [title]="'admin.manuscript.empty.title' | transloco"
        [description]="'admin.manuscript.empty.description' | transloco"
      />
    } @else {
      <ul class="mt-8 flex flex-col gap-8">
        @for (row of rows(); track row.id) {
          <li class="border border-line p-5">
            <h2 class="text-lg">{{ row.title }}</h2>
            <p class="mt-1">
              {{ row.name }} ·
              <span dir="ltr">{{ row.email }}</span>
              @if (row.phone) {
                <span dir="ltr"> · {{ row.phone }}</span>
              }
            </p>
            <p class="mt-1 text-sm opacity-70">
              {{ 'manuscriptStatus.' + row.status | transloco }} · {{ moment(row.createdAt) }}
              @if (row.genre) {
                <span> · {{ row.genre }}</span>
              }
              · {{ 'language.' + row.language | transloco }}
            </p>
            @if (row.summary) {
              <p class="mt-3 max-w-prose">{{ row.summary }}</p>
            }
            @if (row.note) {
              <p class="mt-3 max-w-prose text-sm opacity-80">{{ row.note }}</p>
            }
            @if (row.fileId !== null) {
              <p class="mt-3">
                <button type="button" class="min-h-[44px] underline" (click)="download(row.fileId)">
                  {{ 'admin.manuscript.download' | transloco }}
                </button>
              </p>
            }

            @if (row.handledAt === null) {
              <form class="mt-5 flex flex-col gap-4 border-t border-line pt-5" (ngSubmit)="decide(row.id)">
                <label class="flex max-w-xs flex-col gap-1.5">
                  <span class="text-sm font-medium">{{ 'admin.manuscript.decision' | transloco }}</span>
                  <select
                    [name]="'decision' + row.id"
                    [(ngModel)]="decisions[row.id]"
                    class="min-h-[44px] border border-line px-3 py-2"
                  >
                    <option value="">{{ 'admin.filter.none' | transloco }}</option>
                    @for (value of decisionOptions; track value) {
                      <option [value]="value">{{ 'manuscriptStatus.' + value | transloco }}</option>
                    }
                  </select>
                </label>
                <label class="flex flex-col gap-1.5">
                  <span class="text-sm font-medium">{{ 'admin.manuscript.note' | transloco }}</span>
                  <textarea
                    [name]="'note' + row.id"
                    rows="2"
                    [(ngModel)]="notes[row.id]"
                    class="border border-line px-3 py-2"
                  ></textarea>
                </label>
                <label class="flex items-start gap-3">
                  <input
                    [name]="'project' + row.id"
                    type="checkbox"
                    [(ngModel)]="openProject[row.id]"
                    class="mt-1 size-5"
                  />
                  <span>
                    <span class="font-medium">{{ 'admin.manuscript.openProject' | transloco }}</span>
                    <span class="block text-sm opacity-80">
                      {{ 'admin.manuscript.openProject.text' | transloco }}
                    </span>
                  </span>
                </label>
                @if (openProject[row.id]) {
                  <label class="flex max-w-sm flex-col gap-1.5">
                    <span class="text-sm font-medium">{{ 'admin.project.author' | transloco }}</span>
                    <select
                      [name]="'author' + row.id"
                      [(ngModel)]="authorIds[row.id]"
                      class="min-h-[44px] border border-line px-3 py-2"
                    >
                      <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
                      @for (author of authors.data() ?? []; track author.id) {
                        <option [ngValue]="author.id">{{ author.name }}</option>
                      }
                    </select>
                  </label>
                }
                <div>
                  <button
                    type="submit"
                    class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
                    [disabled]="busy() || !decisions[row.id]"
                  >{{ 'action.save' | transloco }}</button>
                </div>
              </form>
            } @else {
              <p class="mt-4 text-sm">
                {{ 'admin.manuscript.handledAt' | transloco }}: {{ moment(row.handledAt) }}
              </p>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class AdminManuscriptsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly save = fileSaver();

  protected readonly statuses = ['RECEIVED', 'IN_REVIEW', 'ACCEPTED', 'DECLINED'];
  protected readonly decisionOptions = ['IN_REVIEW', 'ACCEPTED', 'DECLINED'];
  protected readonly status = signal('');
  protected readonly rows = signal<readonly ManuscriptRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly decisions: Record<number, string> = {};
  protected readonly notes: Record<number, string> = {};
  protected readonly openProject: Record<number, boolean> = {};
  protected readonly authorIds: Record<number, number | null> = {};

  protected readonly authors = load(() => this.api.authors());
  protected readonly result = load(() =>
    this.api.manuscripts(this.status() === '' ? null : this.status()),
  );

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

  protected setStatus(value: string): void {
    this.status.set(value);
    this.result.reload();
  }

  protected decide(id: number): void {
    const status = this.decisions[id];
    if (!status || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const note = (this.notes[id] ?? '').trim();
    this.api
      .decideManuscript(id, {
        status,
        note: note === '' ? null : note,
        createProject: this.openProject[id] === true,
        authorId: this.authorIds[id] ?? null,
      })
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.busy.set(false);
          this.toasts.show(this.transloco.translate('admin.saved'));
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.busy.set(false);
        },
      });
  }

  protected download(fileId: number): void {
    this.api.downloadFile(fileId).subscribe({
      next: (blob) => this.save(blob, `manuscript-${fileId}`),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
