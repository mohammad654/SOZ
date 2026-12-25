import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { WriterApiService } from '../core/api/writer-api.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { StatusLabelComponent } from '../ui/status-label';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** Every book project of this writer, with the phase each one has reached (R6.1). */
@Component({
  selector: 'soz-writer-projects-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink,
    TranslocoPipe,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <h1>{{ 'writer.nav.projects' | transloco }}</h1>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as projects) {
      @if (projects.length === 0) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'writer.projects.empty.title' | transloco"
          [description]="'writer.projects.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 flex flex-col gap-px border border-line bg-line">
          @for (project of projects; track project.id) {
            <li class="bg-paper p-5">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <a
                    [routerLink]="['/', language.code(), 'writer', 'projects', project.id]"
                    class="title-link font-[family-name:var(--font-display)] text-xl"
                  >{{ project.title }}</a>
                  <p class="mt-1 text-sm opacity-70">
                    {{ 'writer.projects.step' | transloco: { step: project.step | num, steps: project.steps | num } }}
                    · {{ 'phase.' + project.phase | transloco }}
                    · {{ date(project.phaseChangedAt) }}
                  </p>
                  @if (project.expectedPublication) {
                    <p class="mt-1 text-sm opacity-70">
                      {{
                        'writer.projects.expected'
                          | transloco: { date: date(project.expectedPublication) }
                      }}
                    </p>
                  }
                </div>
                <soz-status [label]="statusLabel(project)" [tone]="tone(project)" />
              </div>
              <div
                class="mt-4 h-1 bg-line"
                role="img"
                [attr.aria-label]="
                  'writer.projects.step' | transloco: { step: project.step | num, steps: project.steps | num }
                "
              >
                <div class="h-1 bg-cloth" [style.inline-size.%]="project.progress"></div>
              </div>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class WriterProjectsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.projects());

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

  protected statusLabel(project: { waitingForApproval: boolean; phase: string }): string {
    return project.waitingForApproval
      ? this.transloco.translate('writer.projects.waitsForYou')
      : this.transloco.translate('phase.' + project.phase);
  }

  protected tone(project: {
    waitingForApproval: boolean;
    phase: string;
  }): 'neutral' | 'progress' | 'done' | 'attention' {
    if (project.waitingForApproval) {
      return 'attention';
    }
    if (project.phase === 'PUBLICATION') {
      return 'done';
    }
    return 'progress';
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }
}
