import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { WriterApiService } from '../core/api/writer-api.service';
import { fileSaver } from '../core/download';
import { formatDate, formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PHASES } from './phases';
import { PhaseTrackComponent } from '../ui/phase-track';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { IconComponent } from '../ui/icon';

/**
 * One book project: where it stands, what happened and what was said. In AUTHOR_APPROVAL the
 * writer answers here, and printing waits for that answer (§10).
 */
@Component({
  selector: 'soz-writer-project-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    PhaseTrackComponent,
    LoadingComponent,
    ErrorStateComponent,
    IconComponent,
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
    } @else if (detail(); as view) {
      <h1>{{ view.project.title }}</h1>
      <p class="mt-2 opacity-80">
        {{ 'phase.' + view.project.phase | transloco }}
        <span> · {{ date(view.project.phaseChangedAt) }}</span>
      </p>

      <soz-phase-track
        class="mt-8 d-block"
        [steps]="steps()"
        [currentIndex]="view.project.step - 1"
        [label]="'writer.project.track' | transloco"
        [doneLabel]="'writer.project.done' | transloco"
        [currentLabel]="'writer.project.now' | transloco"
      />

      @if (view.project.expectedPublication) {
        <p class="mt-6 opacity-80">
          {{
            'writer.projects.expected' | transloco: { date: date(view.project.expectedPublication) }
          }}
        </p>
      }

      @if (view.project.waitingForApproval) {
        <section class="mt-12 border border-ink p-5">
          <h2>{{ 'writer.project.decision.title' | transloco }}</h2>
          <p class="mt-2 opacity-80">{{ 'writer.project.decision.text' | transloco }}</p>
          @if (problem()) {
            <p class="mt-4 border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }
          <label class="mt-5 d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'writer.project.decision.comment' | transloco }}</span>
            <textarea
              name="comment"
              rows="5"
              maxlength="4000"
              [(ngModel)]="comment"
              class="w-100 border border-line px-3 py-2"
            ></textarea>
          </label>
          <div class="mt-5 d-flex flex-wrap gap-3">
            <button
              type="button"
              class="min-h-44 bg-cloth px-5 py-2 text-on-cloth"
              [disabled]="saving()"
              (click)="decide(true)"
            >
              {{ 'writer.project.decision.approve' | transloco }}
            </button>
            <button
              type="button"
              class="min-h-44 border border-cloth px-5 py-2"
              [disabled]="saving()"
              (click)="decide(false)"
            >
              {{ 'writer.project.decision.askChanges' | transloco }}
            </button>
          </div>
        </section>
      } @else if (view.project.approvedAt) {
        <p class="mt-10 border border-line px-3 py-2">
          {{ 'writer.project.approvedOn' | transloco: { date: dateTime(view.project.approvedAt) } }}
        </p>
      } @else if (view.project.changesAskedAt) {
        <p class="mt-10 border border-line px-3 py-2">
          {{
            'writer.project.changesOn' | transloco: { date: dateTime(view.project.changesAskedAt) }
          }}
        </p>
      }

      <section class="mt-12">
        <h2>{{ 'writer.project.history' | transloco }}</h2>
        @if (view.history.length === 0) {
          <p class="mt-3 opacity-80">{{ 'writer.project.noHistory' | transloco }}</p>
        } @else {
          <ol class="mt-5 d-flex flex-column gap-5">
            @for (event of view.history; track event.id) {
              <li class="border-start border-2 border-line ps-4">
                <p class="fs-sm opacity-70">{{ dateTime(event.createdAt) }}</p>
                <p class="fw-medium">
                  @if (event.toPhase) {
                    {{
                      'writer.project.movedTo'
                        | transloco: { phase: translate('phase.' + event.toPhase) }
                    }}
                  } @else {
                    {{ 'projectEvent.' + event.kind | transloco }}
                  }
                </p>
                @if (event.note) {
                  <p class="mt-1 text-preline opacity-90">{{ event.note }}</p>
                }
                @if (event.byMe) {
                  <p class="mt-1 fs-sm opacity-70">{{ 'writer.project.byMe' | transloco }}</p>
                }
              </li>
            }
          </ol>
        }
      </section>

      <section class="mt-12">
        <h2>{{ 'writer.nav.documents' | transloco }}</h2>
        @if (view.documents.length === 0) {
          <p class="mt-3 opacity-80">{{ 'writer.documents.none' | transloco }}</p>
        } @else {
          <ul class="mt-5 d-flex flex-column gap-3">
            @for (document of view.documents; track document.id) {
              <li class="d-flex flex-wrap align-items-center justify-content-between gap-3 border-bottom border-line pb-3">
                <span>
                  {{ document.title }}
                  <span class="d-block fs-sm opacity-70">
                    {{ 'documentKind.' + document.kind | transloco }} · {{ date(document.createdAt) }}
                  </span>
                </span>
                <button type="button" class="link min-h-44" (click)="download(document.id, document.fileName)">
                  <soz-icon name="download" [size]="16" />
                  {{ 'action.download' | transloco }}
                </button>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
})
export class WriterProjectPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  private readonly save = fileSaver();
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected comment = '';

  protected readonly result = load(() =>
    this.route.paramMap.pipe(switchMap((params) => this.api.project(params.get('id') ?? ''))),
  );

  protected readonly detail = computed(() => this.result.data());

  protected readonly steps = computed(() =>
    PHASES.map((phase) => ({ key: phase, label: this.transloco.translate('phase.' + phase) })),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('writer.nav.projects'),
        path: '/writer/projects',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected translate(key: string): string {
    return this.transloco.translate(key);
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }

  protected decide(approve: boolean): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.saving()) {
      return;
    }
    const view = this.detail();
    if (!view || this.saving()) {
      return;
    }
    if (!approve && this.comment.trim() === '') {
      this.problem.set('writer.project.decision.commentNeeded');
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.decide(view.project.id, { approve, comment: this.comment.trim() }).subscribe({
      next: () => {
        this.comment = '';
        this.saving.set(false);
        this.result.reload();
        this.toasts.show(
          this.transloco.translate(
            approve ? 'writer.project.decision.sentApproval' : 'writer.project.decision.sentChanges',
          ),
        );
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected download(id: string, fileName: string): void {
    this.api.documentFile(id).subscribe({
      next: (blob) => this.save(blob, fileName),
      error: () => this.toasts.show(this.transloco.translate('state.error.title'), 'problem'),
    });
  }
}
