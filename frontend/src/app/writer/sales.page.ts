import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { WriterApiService } from '../core/api/writer-api.service';
import { formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * Copies sold per book and per month, and what is left in stock (R6.1). The amounts are the sales
 * themselves and the royalty of that month; a cost or a percentage never reaches this screen (D-07).
 */
@Component({
  selector: 'soz-writer-sales-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LoadingComponent, EmptyStateComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'writer.nav.sales' | transloco }}</h1>
    <p class="mt-2 opacity-80">{{ 'writer.sales.intro' | transloco }}</p>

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
          [title]="'writer.sales.empty.title' | transloco"
          [description]="'writer.sales.empty.description' | transloco"
        />
      } @else {
        <dl class="mt-8 grid gap-px border border-line bg-line sm:grid-cols-3">
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.sales.copies' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ count(overview.copies) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.sales.net' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ money(overview.netSales) }}</dd>
          </div>
          <div class="bg-paper p-4">
            <dt class="text-sm opacity-70">{{ 'writer.sales.stock' | transloco }}</dt>
            <dd class="numeric mt-1 text-xl lg:text-2xl">{{ count(overview.stock) }}</dd>
          </div>
        </dl>

        @for (book of overview.books; track book.bookId) {
          <section class="mt-12">
            <h2>{{ book.title }}</h2>
            <p class="mt-1 text-sm opacity-70">
              {{ 'writer.sales.copiesSold' | transloco: { count: count(book.copies) } }}
              · {{ 'writer.sales.inStock' | transloco: { count: count(book.stock) } }}
              · {{ 'bookStatus.' + book.status | transloco }}
            </p>

            @if (book.months.length === 0) {
              <p class="mt-4 opacity-80">{{ 'writer.sales.noMonths' | transloco }}</p>
            } @else {
              <table class="soz-table mt-5 w-full">
                <caption class="sr-only">{{ book.title }}</caption>
                <thead>
                  <tr>
                    <th scope="col" class="text-start">{{ 'writer.sales.month' | transloco }}</th>
                    <th scope="col" class="text-end">{{ 'writer.sales.copies' | transloco }}</th>
                    <th scope="col" class="text-end">{{ 'writer.sales.net' | transloco }}</th>
                    <th scope="col" class="text-end">{{ 'writer.sales.royalty' | transloco }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (month of book.months; track month.month) {
                    <tr>
                      <td class="numeric" dir="ltr">{{ month.month }}</td>
                      <td class="numeric text-end">{{ count(month.copies) }}</td>
                      <td class="numeric text-end">{{ money(month.netSales) }}</td>
                      <td class="numeric text-end">{{ money(month.royalty) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        }
      }
    }
  `,
})
export class WriterSalesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.sales());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('writer.nav.sales'),
        path: '/writer/sales',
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
