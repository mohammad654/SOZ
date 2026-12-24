import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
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
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { PHASES } from '../writer/phases';

/** Every publishing project, with the phase it sits in and who is waiting for whom (§10). */
@Component({
  selector: 'soz-admin-projects-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'admin.nav.projects' | transloco }}</h1>

    <label class="mt-6 flex max-w-xs flex-col gap-1.5">
      <span class="text-sm font-medium">{{ 'admin.project.phase' | transloco }}</span>
      <select [ngModel]="phase()" (ngModelChange)="setPhase($event)" name="phase" class="min-h-[44px] border border-line px-3 py-2">
        <option value="">{{ 'admin.filter.all' | transloco }}</option>
        @for (value of phases; track value) {
          <option [value]="value">{{ 'phase.' + value | transloco }}</option>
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
        [title]="'admin.project.empty.title' | transloco"
        [description]="'admin.project.empty.description' | transloco"
      />
    } @else {
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'admin.nav.projects' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.project.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.project.author' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.project.phase' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.project.waiting' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.project.expected' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>
                <a
                  [routerLink]="['/', language.code(), 'admin', 'projects', row.id]"
                  class="underline"
                >{{ row.title }}</a>
              </td>
              <td>{{ row.authorName }}</td>
              <td>
                {{ 'phase.' + row.phase | transloco }}
                <span class="block text-sm opacity-70">{{ date(row.phaseChangedAt) }}</span>
              </td>
              <td>
                {{
                  (row.waitingForApproval
                    ? 'admin.project.waitingAuthor'
                    : row.approved
                      ? 'admin.project.approved'
                      : 'admin.no'
                  ) | transloco
                }}
              </td>
              <td>{{ row.expectedPublication ? date(row.expectedPublication) : '–' }}</td>
            </tr>
          }
        </tbody>
      </table>
    }

    <form class="mt-12 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="create()">
      <h2>{{ 'admin.project.add' | transloco }}</h2>
      <div class="grid gap-5 md:grid-cols-2">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.title' | transloco }}</span>
          <input name="title" [(ngModel)]="form.title" class="min-h-[44px] border border-line px-3 py-2" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.author' | transloco }}</span>
          <select name="authorId" [(ngModel)]="form.authorId" class="min-h-[44px] border border-line px-3 py-2">
            @for (author of authors.data() ?? []; track author.id) {
              <option [ngValue]="author.id">{{ author.name }}</option>
            }
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.book.language' | transloco }}</span>
          <select name="language" [(ngModel)]="form.language" class="min-h-[44px] border border-line px-3 py-2">
            @for (code of codes; track code) {
              <option [value]="code">{{ 'language.' + code | transloco }}</option>
            }
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'admin.project.expected' | transloco }}</span>
          <input
            name="expectedPublication"
            type="date"
            [(ngModel)]="form.expectedPublication"
            class="min-h-[44px] border border-line px-3 py-2"
          />
        </label>
      </div>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'admin.project.internalNote' | transloco }}</span>
        <textarea
          name="internalNote"
          rows="3"
          [(ngModel)]="form.internalNote"
          class="border border-line px-3 py-2"
        ></textarea>
      </label>
      <div>
        <button
          type="submit"
          class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
          [disabled]="saving() || form.authorId === 0 || form.title.trim() === ''"
        >{{ 'action.save' | transloco }}</button>
      </div>
    </form>
  `,
})
export class AdminProjectsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly phases = PHASES;
  protected readonly codes = LANGUAGES.map((item) => item.code);
  protected readonly phase = signal('');
  protected readonly rows = signal<readonly AdminProjectRow[]>([]);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly authors = load(() => this.api.authors());
  protected readonly result = load(() =>
    this.api.projects(this.phase() === '' ? null : this.phase()),
  );

  protected form: ProjectForm = {
    authorId: 0,
    bookId: null,
    title: '',
    language: 'nl',
    expectedPublication: null,
    internalNote: null,
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.projects'),
        path: '/admin/projects',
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

  protected setPhase(value: string): void {
    this.phase.set(value);
    this.result.reload();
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
        this.form = {
          authorId: 0,
          bookId: null,
          title: '',
          language: 'nl',
          expectedPublication: null,
          internalNote: null,
        };
        this.result.reload();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
