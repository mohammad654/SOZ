import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { fileSaver } from '../../core/download';
import { formatMoney, formatNumber } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { BarChartComponent } from '../../ui/bar-chart';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';

/** The monthly and yearly report, and the file the bookkeeper opens in Excel (R7.5, §9.9). */
@Component({
  selector: 'soz-finance-reports-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    BarChartComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'finance.nav.reports' | transloco }}</h1>

    <div class="mt-6 flex flex-wrap items-end gap-4">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'finance.year' | transloco }}</span>
        <input
          name="year"
          type="number"
          min="2000"
          [ngModel]="year()"
          (ngModelChange)="setYear($event)"
          class="min-h-[44px] border border-line px-3 py-2"
        />
      </label>
      <button type="button" class="min-h-[44px] border border-ink px-5 py-2" (click)="download()">
        {{ 'finance.export' | transloco }}
      </button>
    </div>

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
    } @else if (result.data(); as report) {
      <div class="mt-10">
        <soz-bar-chart
          [points]="points(report.months)"
          [label]="'finance.chart.result' | transloco"
          [locale]="language.locale()"
        />
      </div>

      <table class="soz-table mt-10 w-full">
        <caption class="sr-only">{{ 'finance.nav.reports' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'finance.month' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.copies' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.netSales' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.costs' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.royalties' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.result' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (month of report.months; track month.month) {
            <tr>
              <td>{{ 'month.' + month.month | transloco }}</td>
              <td class="numeric text-end">{{ count(month.copiesSold) }}</td>
              <td class="numeric text-end">{{ money(month.netSales) }}</td>
              <td class="numeric text-end">{{ money(month.costs) }}</td>
              <td class="numeric text-end">{{ money(month.royaltyEarned) }}</td>
              <td class="numeric text-end">{{ money(month.result) }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" class="text-start">{{ 'finance.total' | transloco }}</th>
            <td class="numeric text-end font-bold">{{ count(report.total.copiesSold) }}</td>
            <td class="numeric text-end font-bold">{{ money(report.total.netSales) }}</td>
            <td class="numeric text-end font-bold">{{ money(report.total.costs) }}</td>
            <td class="numeric text-end font-bold">{{ money(report.total.royaltyEarned) }}</td>
            <td class="numeric text-end font-bold">{{ money(report.total.result) }}</td>
          </tr>
        </tfoot>
      </table>
    }
  `,
})
export class FinanceReportsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly saveFile = fileSaver();

  protected readonly year = signal(new Date().getFullYear());
  protected readonly problem = signal<string | null>(null);
  protected readonly result = load(() => this.api.year(this.year()));

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.reports'),
        path: '/admin/finance/reports',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected setYear(year: number): void {
    if (year >= 2000) {
      this.year.set(Number(year));
      this.result.reload();
    }
  }

  protected points(months: readonly { month: number; result: number }[]): { label: string; amount: number }[] {
    return months.map((month) => ({
      label: String(month.month).padStart(2, '0'),
      amount: Number(month.result),
    }));
  }

  protected download(): void {
    this.api.exportYear(this.year()).subscribe({
      next: (blob) => this.saveFile(blob, `soz-year-${this.year()}.csv`),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }
}
