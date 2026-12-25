import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { WriterApiService } from '../core/api/writer-api.service';
import { formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * What was earned, what was paid and what is still open, per book and in total (R6.1). D-07: the
 * portal shows amounts, never a percentage, a cost or a share.
 */
@Component({
  selector: 'soz-writer-royalties-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LoadingComponent, EmptyStateComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'writer.nav.royalties' | transloco }}</h1>
    <p class="mt-2 opacity-80">{{ 'writer.royalties.intro' | transloco }}</p>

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
      @if (overview.books.length === 0) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'writer.royalties.empty.title' | transloco"
          [description]="'writer.royalties.empty.description' | transloco"
        />
      } @else {
        <dl class="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.royalties.earned' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ money(overview.earned) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.royalties.advance' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ money(overview.advance) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.royalties.paid' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ money(overview.paid) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.royalties.open' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ money(overview.open) }}</dd>
          </div>
        </dl>

        <table class="soz-table mt-12 w-full">
          <caption class="sr-only">{{ 'writer.nav.royalties' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'writer.royalties.book' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'writer.sales.copies' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'writer.royalties.earned' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'writer.royalties.paid' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'writer.royalties.open' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of overview.books; track line.bookId) {
              <tr>
                <td>
                  {{ line.title }}
                  @if (!line.hasAgreement) {
                    <span class="block text-sm opacity-70">
                      {{ 'writer.royalties.noAgreement' | transloco }}
                    </span>
                  }
                </td>
                <td class="numeric text-end">{{ count(line.copies) }}</td>
                <td class="numeric text-end">{{ money(line.earned) }}</td>
                <td class="numeric text-end">{{ money(line.paid) }}</td>
                <td class="numeric text-end">{{ money(line.open) }}</td>
              </tr>
            }
          </tbody>
        </table>

        <p class="mt-6 text-sm opacity-80">{{ 'writer.royalties.note' | transloco }}</p>
      }
    }
  `,
})
export class WriterRoyaltiesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.royalties());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('writer.nav.royalties'),
        path: '/writer/royalties',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }
}
