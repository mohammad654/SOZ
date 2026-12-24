import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../../core/api/admin-api.service';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { FinanceSaleRow, ManualSaleForm } from '../../core/api/finance.models';
import { fileSaver } from '../../core/download';
import { formatDate, formatMoney } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { Period, isoDay, thisYear } from './period';

/**
 * The sales ledger (§9.5). A paid web order writes its own rows; a bookshop, an event or a
 * correction is entered here. Rows are never changed afterwards: a correction is a negative row.
 */
@Component({
  selector: 'soz-finance-sales-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'finance.nav.sales' | transloco }}</h1>
    <p class="mt-3 max-w-prose opacity-80">{{ 'finance.sale.intro' | transloco }}</p>

    <form class="mt-6 flex flex-wrap items-end gap-4" (ngSubmit)="apply()">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'finance.from' | transloco }}</span>
        <input name="from" type="date" [(ngModel)]="draft.from" class="min-h-[44px] border border-line px-3 py-2" />
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'finance.to' | transloco }}</span>
        <input name="to" type="date" [(ngModel)]="draft.to" class="min-h-[44px] border border-line px-3 py-2" />
      </label>
      <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper">
        {{ 'finance.apply' | transloco }}
      </button>
      <button type="button" class="min-h-[44px] border border-ink px-5 py-2" (click)="download()">
        {{ 'finance.export' | transloco }}
      </button>
    </form>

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
    } @else {
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'finance.nav.sales' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'finance.sale.date' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.sale.channel' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.copies' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.sale.gross' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.sale.net' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ date(row.soldOn) }}</td>
              <td>
                {{ row.bookTitle }}
                @if (row.orderNumber) {
                  <span class="block text-sm opacity-70" dir="ltr">{{ row.orderNumber }}</span>
                }
              </td>
              <td>
                {{ 'salesChannel.' + row.channel | transloco }}
                @if (row.correction) {
                  <span class="block text-sm">{{ 'finance.sale.correction' | transloco }}</span>
                }
              </td>
              <td class="numeric text-end">{{ row.quantity }}</td>
              <td class="numeric text-end">{{ money(row.grossAmount) }}</td>
              <td class="numeric text-end">{{ money(row.netAmount) }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colspan="3" class="text-start">{{ 'finance.total' | transloco }}</th>
            <td class="numeric text-end font-bold">{{ copies() }}</td>
            <td class="numeric text-end font-bold">{{ money(gross()) }}</td>
            <td class="numeric text-end font-bold">{{ money(net()) }}</td>
          </tr>
        </tfoot>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="save()">
        <h2>{{ 'finance.sale.add' | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.book.title' | transloco }}</span>
            <select name="bookId" [(ngModel)]="form.bookId" class="min-h-[44px] border border-line px-3 py-2">
              @for (book of books(); track book.id) {
                <option [ngValue]="book.id">{{ book.title }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.sale.channel' | transloco }}</span>
            <select name="channel" [(ngModel)]="form.channel" class="min-h-[44px] border border-line px-3 py-2">
              @for (channel of channels; track channel) {
                <option [value]="channel">{{ 'salesChannel.' + channel | transloco }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.sale.date' | transloco }}</span>
            <input
              name="soldOn"
              type="date"
              [(ngModel)]="form.soldOn"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.copies' | transloco }}</span>
            <input
              name="quantity"
              type="number"
              [(ngModel)]="form.quantity"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.sale.gross' | transloco }}</span>
            <input
              name="grossAmount"
              type="number"
              min="0"
              step="0.01"
              [(ngModel)]="form.grossAmount"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.book.vatRate' | transloco }}</span>
            <input
              name="vatRate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              [(ngModel)]="form.vatRate"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
        </div>
        <label class="flex items-start gap-3">
          <input name="correction" type="checkbox" [(ngModel)]="form.correction" class="mt-1 size-5" />
          <span>
            <span class="font-medium">{{ 'finance.sale.correction' | transloco }}</span>
            <span class="block text-sm opacity-80">{{ 'finance.sale.correction.text' | transloco }}</span>
          </span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'finance.note' | transloco }}</span>
          <input name="note" [(ngModel)]="form.note" class="min-h-[44px] border border-line px-3 py-2" />
        </label>
        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
            [disabled]="saving() || form.bookId === 0 || form.quantity === 0"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>
    }
  `,
})
export class FinanceSalesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly admin = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly saveFile = fileSaver();

  protected readonly channels = ['BOOKSHOP', 'EVENT', 'OTHER'];
  protected draft: Period = thisYear();
  private readonly period = signal<Period>({ ...this.draft });
  protected readonly rows = signal<readonly FinanceSaleRow[]>([]);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  private readonly bookList = load(() => this.admin.books(null, null, 0, null));
  protected readonly books = computed(() => this.bookList.data()?.items ?? []);
  protected readonly result = load(() =>
    this.api.sales(this.period().from, this.period().to, null),
  );

  protected readonly copies = computed(() =>
    this.rows().reduce((sum, row) => sum + row.quantity, 0),
  );
  protected readonly gross = computed(() =>
    this.rows().reduce((sum, row) => sum + Number(row.grossAmount), 0),
  );
  protected readonly net = computed(() =>
    this.rows().reduce((sum, row) => sum + Number(row.netAmount), 0),
  );

  protected form: ManualSaleForm = {
    bookId: 0,
    channel: 'BOOKSHOP',
    soldOn: isoDay(new Date()),
    quantity: 1,
    grossAmount: 0,
    vatRate: 9,
    correction: false,
    note: null,
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.sales'),
        path: '/admin/finance/sales',
        noindex: true,
      },
      this.language.code(),
    );
    effect(() => {
      const rows = this.result.data();
      if (rows) {
        this.rows.set(rows);
      }
    });
  }

  protected apply(): void {
    this.period.set({ ...this.draft });
    this.result.reload();
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const quantity = this.form.correction
      ? -Math.abs(this.form.quantity)
      : Math.abs(this.form.quantity);
    this.api
      .addSale({ ...this.form, quantity }, this.period().from, this.period().to)
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.saving.set(false);
          this.form = { ...this.form, quantity: 1, grossAmount: 0, note: null, correction: false };
          this.toasts.show(this.transloco.translate('admin.saved'));
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.saving.set(false);
        },
      });
  }

  protected download(): void {
    const period = this.period();
    this.api.exportSales(period.from, period.to).subscribe({
      next: (blob) => this.saveFile(blob, `soz-sales-${period.from}-${period.to}.csv`),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
