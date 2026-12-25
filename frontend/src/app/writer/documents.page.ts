import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { WriterApiService } from '../core/api/writer-api.service';
import { fileSaver } from '../core/download';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { IconComponent } from '../ui/icon';

/** Contracts, proofs and reports that Soz shared with this writer (R6.1, §11). */
@Component({
  selector: 'soz-writer-documents-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LoadingComponent, EmptyStateComponent, ErrorStateComponent, IconComponent],
  template: `
    <h1>{{ 'writer.nav.documents' | transloco }}</h1>
    <p class="mt-2 opacity-80">{{ 'writer.documents.intro' | transloco }}</p>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as documents) {
      @if (documents.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'writer.documents.empty.title' | transloco"
          [description]="'writer.documents.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 d-flex flex-column gap-px border border-line bg-line">
          @for (document of documents; track document.id) {
            <li class="d-flex flex-wrap align-items-center justify-content-between gap-4 bg-paper p-4">
              <span>
                <span class="fw-medium">{{ document.title }}</span>
                <span class="d-block fs-sm opacity-70">
                  {{ 'documentKind.' + document.kind | transloco }}
                  @if (document.projectTitle) {
                    · {{ document.projectTitle }}
                  }
                  · {{ date(document.createdAt) }}
                  · {{ size(document.sizeBytes) }}
                </span>
              </span>
              <button
                type="button"
                class="min-h-44 border border-cloth px-4 py-2"
                (click)="download(document.id, document.fileName)"
              >
                <soz-icon name="download" [size]="16" />
                {{ 'action.download' | transloco }}
              </button>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class WriterDocumentsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly save = fileSaver();

  protected readonly result = load(() => this.api.documents());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('writer.nav.documents'),
        path: '/writer/documents',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  /** Size in whole kilobytes, because a writer asks "will this fit", not "how many bytes". */
  protected size(bytes: number): string {
    return this.transloco.translate('writer.documents.size', {
      kilobytes: Math.max(1, Math.round(bytes / 1024)),
    });
  }

  protected download(id: number, fileName: string): void {
    this.api.documentFile(id).subscribe({
      next: (blob) => this.save(blob, fileName),
      error: () => this.toasts.show(this.transloco.translate('state.error.title'), 'problem'),
    });
  }
}
