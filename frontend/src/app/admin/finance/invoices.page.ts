import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { InvoiceForm, InvoiceRow } from '../../core/api/finance.models';
import { fileSaver } from '../../core/download';
import { formatDate, formatMoney } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { isoDay } from './period';

/**
 * Invoices and what is still open (R7.3). A number is taken when the invoice is saved and runs
 * without a gap per year; a sent invoice is never edited but credited (§9.8).
 */
@Component({
  selector: 'soz-finance-invoices-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'finance.nav.invoices' | transloco }}</h1>

    <div class="mt-6 d-flex flex-wrap align-items-end gap-4">
      <label class="d-flex flex-column gap-1.5">
        <span class="fs-sm fw-medium">{{ 'finance.invoice.status' | transloco }}</span>
        <select
          name="status"
          [ngModel]="status()"
          (ngModelChange)="setStatus($event)"
          class="min-h-44 border border-line px-3 py-2"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of statuses; track value) {
            <option [value]="value">{{ 'invoiceStatus.' + value | transloco }}</option>
          }
        </select>
      </label>
      <button type="button" class="min-h-44 border border-ink px-5 py-2" (click)="download()">
        {{ 'finance.export' | transloco }}
      </button>
    </div>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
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
      <table class="soz-table mt-8 w-100">
        <caption class="visually-hidden">{{ 'finance.nav.invoices' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'finance.invoice.number' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.invoice.customer' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.invoice.issuedOn' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.invoice.status' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.invoice.total' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.invoice.open' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>
                <a
                  [routerLink]="['/', language.code(), 'admin', 'finance', 'invoices', row.id]"
                  class="link"
                  dir="ltr"
                >{{ row.number }}</a>
                <span class="d-block fs-sm opacity-70">
                  {{ 'invoiceType.' + row.type | transloco }}
                </span>
              </td>
              <td>{{ row.customerName }}</td>
              <td>{{ date(row.issuedOn) }}</td>
              <td>{{ 'invoiceStatus.' + row.status | transloco }}</td>
              <td class="numeric text-end">{{ money(row.total) }}</td>
              <td class="numeric text-end">{{ money(row.open) }}</td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-10 d-flex flex-column gap-6 border-top border-line pt-8" (ngSubmit)="create()">
        <h2>{{ 'finance.invoice.add' | transloco }}</h2>
        <div class="d-grid gap-5 grid-md-2">
          <label class="d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'finance.invoice.type' | transloco }}</span>
            <select name="type" [(ngModel)]="form.type" class="min-h-44 border border-line px-3 py-2">
              @for (value of types; track value) {
                <option [value]="value">{{ 'invoiceType.' + value | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'finance.invoice.customer' | transloco }}</span>
            <input
              name="customerName"
              [(ngModel)]="form.customerName"
              class="min-h-44 border border-line px-3 py-2"
            />
          </label>
          <label class="d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'finance.invoice.email' | transloco }}</span>
            <input
              name="customerEmail"
              type="email"
              dir="ltr"
              [(ngModel)]="form.customerEmail"
              class="min-h-44 border border-line px-3 py-2"
            />
          </label>
          <label class="d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'finance.invoice.issuedOn' | transloco }}</span>
            <input
              name="issuedOn"
              type="date"
              [(ngModel)]="form.issuedOn"
              class="min-h-44 border border-line px-3 py-2"
            />
          </label>
          <label class="d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'finance.invoice.dueOn' | transloco }}</span>
            <input
              name="dueOn"
              type="date"
              [(ngModel)]="form.dueOn"
              class="min-h-44 border border-line px-3 py-2"
            />
          </label>
          <label class="d-flex flex-column gap-1.5">
            <span class="fs-sm fw-medium">{{ 'finance.invoice.address' | transloco }}</span>
            <textarea
              name="customerAddress"
              rows="3"
              [(ngModel)]="form.customerAddress"
              class="border border-line px-3 py-2"
            ></textarea>
          </label>
        </div>

        <h3>{{ 'finance.invoice.lines' | transloco }}</h3>
        @for (line of form.lines; track $index) {
          <div class="d-grid gap-4 border border-line p-4 grid-md-4">
            <label class="d-flex flex-column gap-1.5 col-span-md-2">
              <span class="fs-sm fw-medium">{{ 'finance.invoice.description' | transloco }}</span>
              <input
                [name]="'description' + $index"
                [(ngModel)]="line.description"
                class="min-h-44 border border-line px-3 py-2"
              />
            </label>
            <label class="d-flex flex-column gap-1.5">
              <span class="fs-sm fw-medium">{{ 'finance.invoice.quantity' | transloco }}</span>
              <input
                [name]="'quantity' + $index"
                type="number"
                min="0.01"
                step="0.01"
                [(ngModel)]="line.quantity"
                class="min-h-44 border border-line px-3 py-2"
              />
            </label>
            <label class="d-flex flex-column gap-1.5">
              <span class="fs-sm fw-medium">{{ 'finance.invoice.unitPrice' | transloco }}</span>
              <input
                [name]="'unitPrice' + $index"
                type="number"
                min="0"
                step="0.01"
                [(ngModel)]="line.unitPrice"
                class="min-h-44 border border-line px-3 py-2"
              />
            </label>
            <label class="d-flex flex-column gap-1.5">
              <span class="fs-sm fw-medium">{{ 'admin.book.vatRate' | transloco }}</span>
              <input
                [name]="'vatRate' + $index"
                type="number"
                min="0"
                max="100"
                step="0.01"
                [(ngModel)]="line.vatRate"
                class="min-h-44 border border-line px-3 py-2"
              />
            </label>
          </div>
        }
        <div class="d-flex flex-wrap align-items-center gap-4">
          <button type="button" class="link min-h-44" (click)="addLine()">
            {{ 'finance.invoice.addLine' | transloco }}
          </button>
          <button
            type="submit"
            class="min-h-44 bg-cloth px-5 py-2 text-gold"
            [disabled]="saving() || form.customerName.trim() === ''"
          >{{ 'finance.invoice.save' | transloco }}</button>
        </div>
      </form>
    }
  `,
})
export class FinanceInvoicesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly saveFile = fileSaver();

  protected readonly statuses = ['DRAFT', 'SENT', 'PAID', 'CREDITED'];
  protected readonly types = ['SALE', 'ROYALTY'];
  protected readonly status = signal('');
  protected readonly rows = signal<readonly InvoiceRow[]>([]);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() =>
    this.api.invoices(this.status() === '' ? null : this.status()),
  );

  protected form: InvoiceForm = this.empty();

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.invoices'),
        path: '/admin/finance/invoices',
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

  private empty(): InvoiceForm {
    return {
      type: 'SALE',
      authorId: null,
      orderId: null,
      customerName: '',
      customerAddress: null,
      customerEmail: null,
      issuedOn: isoDay(new Date()),
      dueOn: null,
      note: null,
      lines: [{ description: '', quantity: 1, unitPrice: 0, vatRate: 9 }],
    };
  }

  protected setStatus(value: string): void {
    this.status.set(value);
    this.result.reload();
  }

  protected addLine(): void {
    this.form.lines = [
      ...this.form.lines,
      { description: '', quantity: 1, unitPrice: 0, vatRate: 9 },
    ];
  }

  protected create(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.createInvoice(this.form).subscribe({
      next: (detail) => {
        this.saving.set(false);
        this.form = this.empty();
        this.result.reload();
        this.toasts.show(detail.invoice.number);
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected download(): void {
    this.api.exportInvoices(this.status() === '' ? null : this.status()).subscribe({
      next: (blob) => this.saveFile(blob, 'soz-invoices.csv'),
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
