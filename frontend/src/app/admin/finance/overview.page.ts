import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { formatMoney, formatNumber } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { BarChartComponent } from '../../ui/bar-chart';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { AdminBarComponent, AdminHeaderComponent, AdminTile, AdminTilesComponent } from '../admin-ui';
import { FinancePeriodComponent, Period, thisYear } from './period';

/** The period in one screen: what came in, what went out, what is owed and what is left (R7.2). */
@Component({
  selector: 'soz-finance-overview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    BarChartComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    FinancePeriodComponent,
  ],
  template: `
    <soz-admin-header [title]="'finance.nav.overview' | transloco" (refresh)="result.reload()" />

    <soz-admin-bar [title]="'finance.period' | transloco">
      <soz-finance-period
        [fieldId]="'overview'"
        [(from)]="draft.from"
        [(to)]="draft.to"
        (apply)="apply()"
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
    } @else if (result.data(); as overview) {
      <soz-admin-tiles [tiles]="tiles()" [filters]="false" />

      <div class="mt-10 d-grid gap-10 grid-lg-2">
        <soz-bar-chart
          [points]="overview.netSalesPerMonth"
          [label]="'finance.chart.netSales' | transloco"
          [locale]="language.locale()"
        />
        <soz-bar-chart
          [points]="overview.resultPerMonth"
          [label]="'finance.chart.result' | transloco"
          [locale]="language.locale()"
        />
      </div>

      <soz-admin-bar [title]="'finance.perBook' | transloco" />
      @if (overview.books.length === 0) {
        <soz-empty-state
          class="mt-4 d-block"
          [title]="'finance.empty.title' | transloco"
          [description]="'finance.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'finance.perBook' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.book.title' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'finance.copies' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'finance.netSales' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'finance.costs' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'finance.royalties' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'finance.result' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (book of overview.books; track book.bookId) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'finance', 'books', book.bookId]"
                      class="link fw-medium"
                    >{{ book.title }}</a>
                  </td>
                  <td class="numeric text-end">{{ count(book.copies) }}</td>
                  <td class="numeric text-end">{{ money(book.netSales) }}</td>
                  <td class="numeric text-end">{{ money(book.costs) }}</td>
                  <td class="numeric text-end">{{ money(book.royaltyEarned) }}</td>
                  <td class="numeric text-end fw-semibold">{{ money(book.result) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
})
export class FinanceOverviewPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly transloco = inject(TranslocoService);

  protected draft: Period = thisYear();
  private readonly period = signal<Period>({ ...this.draft });

  protected readonly result = load(() =>
    this.api.overview(this.period().from, this.period().to),
  );

  /** The four figures of the period. They report only; nothing here filters. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const overview = this.result.data();
    return [
      {
        key: 'netSales',
        label: this.transloco.translate('finance.netSales'),
        count: null,
        text: this.money(overview?.netSales ?? 0),
        note: `${this.count(overview?.copiesSold ?? 0)} ${this.transloco.translate('finance.copies')}`,
        icon: 'bag',
        tone: 'ok',
      },
      {
        key: 'costs',
        label: this.transloco.translate('finance.costs'),
        count: null,
        text: this.money(overview?.costs ?? 0),
        icon: 'card',
        tone: 'wait',
      },
      {
        key: 'royalties',
        label: this.transloco.translate('finance.royalties'),
        count: null,
        text: this.money(overview?.royaltyEarned ?? 0),
        note: `${this.transloco.translate('finance.owedToAuthors')}: ${this.money(overview?.owedToAuthors ?? 0)}`,
        icon: 'feather',
        tone: 'info',
      },
      {
        key: 'result',
        label: this.transloco.translate('finance.result'),
        count: null,
        text: this.money(overview?.result ?? 0),
        note: `${this.transloco.translate('finance.invoicesOpen')}: ${this.money(overview?.invoicesOpen ?? 0)}`,
        icon: 'award',
        tone: 'primary',
      },
    ];
  });

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.overview'),
        path: '/admin/finance',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected apply(): void {
    this.period.set({ ...this.draft });
    this.result.reload();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }
}
