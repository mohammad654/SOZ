import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import { IconComponent } from '../../ui/icon';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { AdminBarComponent, AdminHeaderComponent, AdminTile, AdminTilesComponent } from '../admin-ui';

/** The monthly and yearly report, and the file the bookkeeper opens in Excel (R7.5, §9.9). */
@Component({
  selector: 'soz-finance-reports-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    IconComponent,
    BarChartComponent,
    LoadingComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
  ],
  template: `
    <soz-admin-header [title]="'finance.nav.reports' | transloco" (refresh)="result.reload()">
      <button type="button" class="btn btn-secondary btn-sm" (click)="download()">
        <soz-icon [name]="'download'" [size]="16" />
        {{ 'finance.export' | transloco }}
      </button>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [filters]="false" />

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <soz-admin-bar [title]="'finance.nav.reports' | transloco">
      <label class="d-flex align-items-center gap-2 fs-sm" for="report-year">
        {{ 'finance.year' | transloco }}
      </label>
      <input
        id="report-year"
        name="year"
        type="number"
        min="2000"
        class="form-control form-control-sm w-auto"
        [ngModel]="year()"
        (ngModelChange)="setYear($event)"
      />
    </soz-admin-bar>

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

      <div class="table-card mt-4">
        <table class="soz-table w-100">
        <caption class="visually-hidden">{{ 'finance.nav.reports' | transloco }}</caption>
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
            <td class="numeric text-end fw-bold">{{ count(report.total.copiesSold) }}</td>
            <td class="numeric text-end fw-bold">{{ money(report.total.netSales) }}</td>
            <td class="numeric text-end fw-bold">{{ money(report.total.costs) }}</td>
            <td class="numeric text-end fw-bold">{{ money(report.total.royaltyEarned) }}</td>
            <td class="numeric text-end fw-bold">{{ money(report.total.result) }}</td>
          </tr>
        </tfoot>
        </table>
      </div>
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

  /** What the whole year came to. These tiles report only. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const total = this.result.data()?.total;
    return [
      {
        key: 'copies',
        label: this.transloco.translate('finance.copies'),
        count: total?.copiesSold ?? 0,
        icon: 'book',
        tone: 'info',
      },
      {
        key: 'netSales',
        label: this.transloco.translate('finance.netSales'),
        count: null,
        text: this.money(total?.netSales ?? 0),
        icon: 'bag',
        tone: 'ok',
      },
      {
        key: 'costs',
        label: this.transloco.translate('finance.costs'),
        count: null,
        text: this.money(total?.costs ?? 0),
        icon: 'card',
        tone: 'wait',
      },
      {
        key: 'royalties',
        label: this.transloco.translate('finance.royalties'),
        count: null,
        text: this.money(total?.royaltyEarned ?? 0),
        icon: 'feather',
        tone: '',
      },
      {
        key: 'result',
        label: this.transloco.translate('finance.result'),
        count: null,
        text: this.money(total?.result ?? 0),
        icon: 'award',
        tone: 'primary',
      },
    ];
  });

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
