import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { formatMoney, formatNumber } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { BarChartComponent } from '../../ui/bar-chart';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { Period, thisYear } from './period';

/** The period in one screen: what came in, what went out, what is owed and what is left (R7.2). */
@Component({
  selector: 'soz-finance-overview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    BarChartComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'finance.nav.overview' | transloco }}</h1>

    <form class="mt-6 flex flex-wrap items-end gap-4" (ngSubmit)="apply()">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'finance.from' | transloco }}</span>
        <input
          name="from"
          type="date"
          [(ngModel)]="draft.from"
          class="min-h-[44px] border border-line px-3 py-2"
        />
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'finance.to' | transloco }}</span>
        <input
          name="to"
          type="date"
          [(ngModel)]="draft.to"
          class="min-h-[44px] border border-line px-3 py-2"
        />
      </label>
      <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper">
        {{ 'finance.apply' | transloco }}
      </button>
    </form>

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
      <dl class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div class="border border-line p-4">
          <dt class="text-sm opacity-70">{{ 'finance.netSales' | transloco }}</dt>
          <dd class="numeric mt-1 text-xl">{{ money(overview.netSales) }}</dd>
          <dd class="text-sm opacity-70">
            {{ count(overview.copiesSold) }} {{ 'finance.copies' | transloco }}
          </dd>
        </div>
        <div class="border border-line p-4">
          <dt class="text-sm opacity-70">{{ 'finance.costs' | transloco }}</dt>
          <dd class="numeric mt-1 text-xl">{{ money(overview.costs) }}</dd>
        </div>
        <div class="border border-line p-4">
          <dt class="text-sm opacity-70">{{ 'finance.royalties' | transloco }}</dt>
          <dd class="numeric mt-1 text-xl">{{ money(overview.royaltyEarned) }}</dd>
          <dd class="text-sm opacity-70">
            {{ 'finance.owedToAuthors' | transloco }}: {{ money(overview.owedToAuthors) }}
          </dd>
        </div>
        <div class="border border-ink p-4">
          <dt class="text-sm opacity-70">{{ 'finance.result' | transloco }}</dt>
          <dd class="numeric mt-1 text-xl">{{ money(overview.result) }}</dd>
          <dd class="text-sm opacity-70">
            {{ 'finance.invoicesOpen' | transloco }}: {{ money(overview.invoicesOpen) }}
          </dd>
        </div>
      </dl>

      <div class="mt-10 grid gap-10 lg:grid-cols-2">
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

      <h2 class="mt-12">{{ 'finance.perBook' | transloco }}</h2>
      <table class="soz-table mt-4 w-full">
        <caption class="sr-only">{{ 'finance.perBook' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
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
                  class="underline"
                >{{ book.title }}</a>
              </td>
              <td class="numeric text-end">{{ count(book.copies) }}</td>
              <td class="numeric text-end">{{ money(book.netSales) }}</td>
              <td class="numeric text-end">{{ money(book.costs) }}</td>
              <td class="numeric text-end">{{ money(book.royaltyEarned) }}</td>
              <td class="numeric text-end">{{ money(book.result) }}</td>
            </tr>
          }
        </tbody>
      </table>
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
