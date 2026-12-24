import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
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
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** Every document staff keeps, and whether the writer can see it in the portal. */
@Component({
  selector: 'soz-admin-documents-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'admin.nav.documents' | transloco }}</h1>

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
        [title]="'admin.document.empty.title' | transloco"
        [description]="'admin.document.empty.description' | transloco"
      />
    } @else {
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'admin.nav.documents' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.document.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.belongsTo' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.kind' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.document.visible' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>
                {{ row.title }}
                <span class="block text-sm opacity-70" dir="ltr">{{ row.fileName }}</span>
              </td>
              <td>
                {{ row.projectTitle ?? row.authorName ?? '–' }}
                <span class="block text-sm opacity-70">{{ date(row.createdAt) }}</span>
              </td>
              <td>{{ 'documentKind.' + row.kind | transloco }}</td>
              <td>{{ (row.visibleToAuthor ? 'admin.yes' : 'admin.no') | transloco }}</td>
              <td class="flex flex-wrap justify-end gap-3 text-end">
                <button type="button" class="min-h-[44px] underline" (click)="download(row)">
                  {{ 'admin.document.download' | transloco }}
                </button>
                <button
                  type="button"
                  class="min-h-[44px] underline"
                  [disabled]="busy()"
                  (click)="toggleVisible(row)"
                >
                  {{ (row.visibleToAuthor ? 'admin.document.hide' : 'admin.document.share') | transloco }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminDocumentsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly save = fileSaver();

  protected readonly rows = signal<readonly AdminDocumentRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() => this.api.documents());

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

  protected toggleVisible(row: AdminDocumentRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.setDocumentVisible(row.id, !row.visibleToAuthor).subscribe({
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

  protected download(row: AdminDocumentRow): void {
    this.api.downloadFile(row.fileId).subscribe({
      next: (blob) => this.save(blob, row.fileName),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
