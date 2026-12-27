import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { formatDate, formatMoney, formatNumber } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { BarChartComponent } from '../../ui/bar-chart';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { AdminBarComponent, AdminHeaderComponent } from '../admin-ui';
import { isoDay } from './period';

/**
 * One book at one moment: what it cost, what it earned, what each writer is owed and what Soz keeps
 * (R7.7). The share is shown here because this screen belongs to the owner, not to the writer (D-07).
 */
@Component({
  selector: 'soz-finance-book-result-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    BarChartComponent,
    LoadingComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminBarComponent,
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
    } @else if (result.data(); as book) {
      <soz-admin-header [title]="book.title" (refresh)="result.reload()">
        <button type="button" class="btn btn-secondary btn-sm" (click)="back()">
          {{ 'action.back' | transloco }}
        </button>
      </soz-admin-header>
      <p class="mt-3 opacity-80">
        {{ 'finance.upTo' | transloco }} {{ date(book.upTo) }} ·
        {{ 'admin.book.stock' | transloco }}: {{ count(book.stock) }}
      </p>

      <soz-admin-bar [title]="'finance.period' | transloco">
        <label class="d-flex align-items-center gap-2 fs-sm" for="book-result-upto">
          {{ 'finance.upTo' | transloco }}
        </label>
        <input
          id="book-result-upto"
          name="upTo"
          type="date"
          class="form-control form-control-sm w-auto"
          [ngModel]="upTo()"
          (ngModelChange)="setUpTo($event)"
        />
      </soz-admin-bar>

      <dl class="mt-8 d-grid gap-3 grid-sm-2 grid-lg-4">
        <div class="panel panel-round border border-line p-4">
          <dt class="eyebrow mb-1">{{ 'finance.netSales' | transloco }}</dt>
          <dd class="numeric mb-0 fs-xl">{{ money(book.netSales) }}</dd>
          <dd class="mb-0 fs-sm opacity-70">
            {{ count(book.copiesSold) }} {{ 'finance.copies' | transloco }}
          </dd>
        </div>
        <div class="panel panel-round border border-line p-4">
          <dt class="eyebrow mb-1">{{ 'finance.costs' | transloco }}</dt>
          <dd class="numeric mb-0 fs-xl">{{ money(book.costs) }}</dd>
        </div>
        <div class="panel panel-round border border-line p-4">
          <dt class="eyebrow mb-1">{{ 'finance.royalties' | transloco }}</dt>
          <dd class="numeric mb-0 fs-xl">{{ money(book.royaltyEarned) }}</dd>
          <dd class="mb-0 fs-sm opacity-70">
            {{ 'finance.owedToAuthors' | transloco }}: {{ money(book.owedToAuthors) }}
          </dd>
        </div>
        <div class="panel panel-round border border-ink p-4">
          <dt class="eyebrow mb-1">{{ 'finance.result' | transloco }}</dt>
          <dd class="numeric mb-0 fs-xl">{{ money(book.result) }}</dd>
        </div>
      </dl>

      <div class="mt-10">
        <soz-bar-chart
          [points]="book.netSalesPerMonth"
          [label]="'finance.chart.netSales' | transloco"
          [locale]="language.locale()"
        />
      </div>

      <soz-admin-bar [title]="'finance.authors' | transloco" />
      <div class="table-card mt-4">
        <table class="soz-table w-100">
        <caption class="visually-hidden">{{ 'finance.authors' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.project.author' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.model' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.earned' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.advance' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.paidOut' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.owed' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (author of book.authors; track author.authorId) {
            <tr>
              <td>{{ author.authorName }}</td>
              <td>
                @if (author.model) {
                  <span>{{ 'royaltyModel.' + author.model | transloco }}</span>
                  @if (author.share !== null) {
                    <span class="d-block fs-sm opacity-70">{{ author.share }}%</span>
                  }
                  @if (author.amountPerCopy !== null) {
                    <span class="d-block fs-sm opacity-70">{{ money(author.amountPerCopy) }}</span>
                  }
                } @else {
                  <span>–</span>
                }
              </td>
              <td class="numeric text-end">{{ money(author.earned) }}</td>
              <td class="numeric text-end">{{ money(author.advance) }}</td>
              <td class="numeric text-end">{{ money(author.paidOut) }}</td>
              <td class="numeric text-end">{{ money(author.owed) }}</td>
            </tr>
          }
        </tbody>
        </table>
      </div>

      <soz-admin-bar [title]="'finance.nav.costs' | transloco" />
      <div class="table-card mt-4">
        <table class="soz-table w-100">
        <caption class="visually-hidden">{{ 'finance.nav.costs' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'finance.cost.date' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.cost.description' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.cost.category' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.cost.amount' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (cost of book.costRows; track cost.id) {
            <tr>
              <td>{{ date(cost.incurredOn) }}</td>
              <td>
                {{ cost.description }}
                @if (cost.supplier) {
                  <span class="d-block fs-sm opacity-70">{{ cost.supplier }}</span>
                }
              </td>
              <td>{{ 'costCategory.' + cost.category | transloco }}</td>
              <td class="numeric text-end">{{ money(cost.amount) }}</td>
            </tr>
          }
        </tbody>
        </table>
      </div>
    }
  `,
})
export class FinanceBookResultPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  protected readonly upTo = signal(isoDay(new Date()));
  private readonly bookId = signal<number | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const id = Number(params.get('id'));
        this.bookId.set(id);
        return this.api.book(id, this.upTo());
      }),
    ),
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

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'finance']);
  }

  protected setUpTo(day: string): void {
    this.upTo.set(day);
    this.result.reload();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
