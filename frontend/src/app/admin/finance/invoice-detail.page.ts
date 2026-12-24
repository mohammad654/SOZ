import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, switchMap } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { InvoiceDetail } from '../../core/api/finance.models';
import { formatDate, formatMoney } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { isoDay } from './period';

/**
 * One invoice, laid out to be printed as it stands (D-12 does the same for a quote). Sending it,
 * booking a payment and crediting it are the only things that can happen to it (§9.8).
 */
@Component({
  selector: 'soz-finance-invoice-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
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
    } @else if (detail(); as detail) {
      <article class="mx-auto max-w-2xl">
        <header class="flex flex-wrap items-start justify-between gap-6">
          <div>
            <h1 class="text-2xl" dir="ltr">{{ detail.invoice.number }}</h1>
            <p class="mt-1">
              {{ 'invoiceType.' + detail.invoice.type | transloco }} ·
              {{ 'invoiceStatus.' + detail.invoice.status | transloco }}
            </p>
          </div>
          <dl class="text-sm">
            <dt class="opacity-70">{{ 'finance.invoice.issuedOn' | transloco }}</dt>
            <dd>{{ date(detail.invoice.issuedOn) }}</dd>
            @if (detail.invoice.dueOn) {
              <dt class="mt-2 opacity-70">{{ 'finance.invoice.dueOn' | transloco }}</dt>
              <dd>{{ date(detail.invoice.dueOn) }}</dd>
            }
          </dl>
        </header>

        <section class="mt-8">
          <h2 class="text-sm font-medium opacity-70">{{ 'finance.invoice.customer' | transloco }}</h2>
          <p class="mt-1">{{ detail.invoice.customerName }}</p>
          @if (detail.customerAddress) {
            <p class="whitespace-pre-line">{{ detail.customerAddress }}</p>
          }
          @if (detail.customerEmail) {
            <p dir="ltr">{{ detail.customerEmail }}</p>
          }
        </section>

        <table class="soz-table mt-8 w-full">
          <caption class="sr-only">{{ 'finance.invoice.lines' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'finance.invoice.description' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.invoice.quantity' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.invoice.unitPrice' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.book.vatRate' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.invoice.lineTotal' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of detail.lines; track line.id) {
              <tr>
                <td>{{ line.description }}</td>
                <td class="numeric text-end">{{ line.quantity }}</td>
                <td class="numeric text-end">{{ money(line.unitPrice) }}</td>
                <td class="numeric text-end">{{ line.vatRate }}%</td>
                <td class="numeric text-end">{{ money(line.lineTotal) }}</td>
              </tr>
            }
          </tbody>
        </table>

        <dl class="mt-6 grid grid-cols-2 gap-y-1">
          <dt>{{ 'finance.invoice.subtotal' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.subtotal) }}</dd>
          <dt>{{ 'admin.order.vat' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.vatAmount) }}</dd>
          <dt class="font-bold">{{ 'finance.invoice.total' | transloco }}</dt>
          <dd class="numeric text-end font-bold">{{ money(detail.invoice.total) }}</dd>
          <dt>{{ 'finance.invoice.paid' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.paidAmount) }}</dd>
          <dt>{{ 'finance.invoice.open' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.open) }}</dd>
        </dl>

        @if (detail.note) {
          <p class="mt-6 max-w-prose whitespace-pre-line">{{ detail.note }}</p>
        }
        @if (detail.creditOfNumber) {
          <p class="mt-4 text-sm" dir="ltr">
            {{ 'finance.invoice.creditOf' | transloco }} {{ detail.creditOfNumber }}
          </p>
        }
      </article>

      <div class="mt-10 border-t border-line pt-8 print:hidden">
        @if (problem()) {
          <p class="mb-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        <div class="flex flex-wrap items-center gap-4">
          <button type="button" class="min-h-[44px] border border-ink px-5 py-2" (click)="print()">
            {{ 'finance.invoice.print' | transloco }}
          </button>
          @if (detail.invoice.status === 'DRAFT') {
            <button
              type="button"
              class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
              [disabled]="busy()"
              (click)="send()"
            >{{ 'finance.invoice.send' | transloco }}</button>
          }
          @if (detail.invoice.status !== 'CREDITED') {
            <button
              type="button"
              class="min-h-[44px] border border-ink px-5 py-2"
              [disabled]="busy()"
              (click)="credit()"
            >{{ 'finance.invoice.credit' | transloco }}</button>
          }
        </div>

        @if (detail.invoice.open > 0 && detail.invoice.status !== 'CREDITED') {
          <form class="mt-8 flex flex-wrap items-end gap-4" (ngSubmit)="pay()">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'finance.invoice.payment' | transloco }}</span>
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                [(ngModel)]="amount"
                class="min-h-[44px] border border-line px-3 py-2"
              />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'finance.invoice.paidOn' | transloco }}</span>
              <input
                name="paidOn"
                type="date"
                [(ngModel)]="paidOn"
                class="min-h-[44px] border border-line px-3 py-2"
              />
            </label>
            <button
              type="submit"
              class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
              [disabled]="busy() || amount <= 0"
            >{{ 'action.save' | transloco }}</button>
          </form>
        }
      </div>
    }
  `,
})
export class FinanceInvoiceDetailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  private readonly invoiceId = signal<number | null>(null);
  private readonly changed = signal<InvoiceDetail | null>(null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const id = Number(params.get('id'));
        this.invoiceId.set(id);
        this.changed.set(null);
        return this.api.invoice(id);
      }),
    ),
  );

  protected readonly detail = computed(() => this.changed() ?? this.result.data());
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected amount = 0;
  protected paidOn = isoDay(new Date());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.invoices'),
        path: '/admin/finance/invoices',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected send(): void {
    const id = this.invoiceId();
    if (id !== null) {
      this.run(this.api.sendInvoice(id));
    }
  }

  protected credit(): void {
    const id = this.invoiceId();
    if (id !== null) {
      this.run(this.api.creditInvoice(id));
    }
  }

  protected pay(): void {
    const id = this.invoiceId();
    if (id !== null) {
      this.run(this.api.payInvoice(id, this.amount, this.paidOn));
    }
  }

  private run(call: Observable<InvoiceDetail>): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    call.subscribe({
      next: (detail) => {
        this.changed.set(detail);
        this.busy.set(false);
        this.amount = 0;
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  /** The page is the print layout, so printing is the browser's own print (D-12). */
  protected print(): void {
    this.document.defaultView?.print();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
