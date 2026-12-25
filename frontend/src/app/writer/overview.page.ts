import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { WriterApiService } from '../core/api/writer-api.service';
import { formatDate, formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { StatusLabelComponent } from '../ui/status-label';
import { IsolatePipe } from '../core/i18n/i18n.pipes';

/** The first screen of the writer portal: where every book stands and what is still open (R6.1). */
@Component({
  selector: 'soz-writer-overview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink,
    TranslocoPipe,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, IsolatePipe],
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
    } @else if (result.data(); as overview) {
      <h1>{{ 'writer.overview.title' | transloco: { name: overview.authorName ?? '' | bidi } }}</h1>

      @if (!overview.linkedToAuthor) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'writer.notLinked.title' | transloco"
          [description]="'writer.notLinked.description' | transloco"
        />
      } @else {
        <dl class="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.overview.projects' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ count(overview.projects) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.overview.waiting' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ count(overview.waitingForMyApproval) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.overview.copies' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ count(overview.copiesSold) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.overview.open' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ money(overview.royaltyOpen) }}</dd>
          </div>
        </dl>

        @if (overview.waitingForMyApproval > 0) {
          <p class="mt-8">
            <soz-status
              [label]="'writer.overview.approvalWaits' | transloco"
              tone="attention"
            />
          </p>
        }

        @if (overview.latestProject; as project) {
          <section class="mt-12">
            <h2>{{ 'writer.overview.latestProject' | transloco }}</h2>
            <p class="mt-3 font-[family-name:var(--font-display)] text-xl">{{ project.title }}</p>
            <p class="mt-1 opacity-80">
              {{ 'phase.' + project.phase | transloco }}
              <span> · {{ date(project.phaseChangedAt) }}</span>
            </p>
            <p class="mt-4">
              <a
                [routerLink]="['/', language.code(), 'writer', 'projects', project.id]"
                class="underline"
              >{{ 'writer.overview.openProject' | transloco }}</a>
            </p>
          </section>
        }

        @if (overview.unreadNotifications > 0) {
          <p class="mt-10">
            <a [routerLink]="['/', language.code(), 'writer', 'notifications']" class="underline">
              {{
                'writer.overview.unread'
                  | transloco: { count: count(overview.unreadNotifications) }
              }}
            </a>
          </p>
        }
      }
    }
  `,
})
export class WriterOverviewPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.overview());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('writer.menu'), path: '/writer', noindex: true },
      this.language.code(),
    );
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }
}
