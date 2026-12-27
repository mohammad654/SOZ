import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, switchMap } from 'rxjs';
import { DetailScreen, writeDetail } from '../../core/write';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { InvoiceDetail } from '../../core/api/finance.models';
import { formatDate, formatMoney } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { AdminHeaderComponent } from '../admin-ui';
import { isoDay } from './period';

/**
 * One invoice, laid out to be printed as it stands (D-12 does the same for a quote). Sending it,
 * booking a payment and crediting it are the only things that can happen to it (§9.8).
 */
@Component({
  selector: 'soz-finance-invoice-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    LoadingComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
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
    } @else if (detail(); as detail) {
      <soz-admin-header [title]="detail.invoice.number" (refresh)="result.reload()">
        <button type="button" class="btn btn-secondary btn-sm no-print" (click)="back()">
          {{ 'action.back' | transloco }}
        </button>
      </soz-admin-header>

      <article class="mt-6">
        <dl class="d-grid grid-2 gap-3 grid-sm-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.invoice.status' | transloco }}</dt>
            <dd class="mb-0 fs-lg">
              {{ 'invoiceStatus.' + detail.invoice.status | transloco }}
            </dd>
            <dd class="mb-0 fs-sm opacity-70">
              {{ 'invoiceType.' + detail.invoice.type | transloco }}
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.invoice.issuedOn' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(detail.invoice.issuedOn) }}</dd>
            @if (detail.invoice.dueOn) {
              <dd class="mb-0 fs-sm opacity-70">
                {{ 'finance.invoice.dueOn' | transloco }}: {{ date(detail.invoice.dueOn) }}
              </dd>
            }
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.invoice.customer' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ detail.invoice.customerName }}</dd>
            @if (detail.customerAddress) {
              <dd class="mb-0 text-preline fs-sm opacity-70">{{ detail.customerAddress }}</dd>
            }
            @if (detail.customerEmail) {
              <dd class="mb-0 fs-sm opacity-70" dir="ltr">{{ detail.customerEmail }}</dd>
            }
          </div>
        </dl>

        <div class="table-card mt-6">
        <table class="soz-table w-100">
          <caption class="visually-hidden">{{ 'finance.invoice.lines' | transloco }}</caption>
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
        </div>

        <dl class="mt-6 panel panel-round border border-line p-4 d-grid grid-2 row-gap-1">
          <dt>{{ 'finance.invoice.subtotal' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.subtotal) }}</dd>
          <dt>{{ 'admin.order.vat' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.vatAmount) }}</dd>
          <dt class="fw-bold">{{ 'finance.invoice.total' | transloco }}</dt>
          <dd class="numeric text-end fw-bold">{{ money(detail.invoice.total) }}</dd>
          <dt>{{ 'finance.invoice.paid' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.paidAmount) }}</dd>
          <dt>{{ 'finance.invoice.open' | transloco }}</dt>
          <dd class="numeric text-end">{{ money(detail.invoice.open) }}</dd>
        </dl>

        @if (detail.note) {
          <p class="mt-6 mw-prose text-preline">{{ detail.note }}</p>
        }
        @if (detail.creditOfNumber) {
          <p class="mt-4 fs-sm" dir="ltr">
            {{ 'finance.invoice.creditOf' | transloco }} {{ detail.creditOfNumber }}
          </p>
        }
      </article>

      <div class="mt-8 panel panel-round border border-line p-4 no-print">
        @if (problem()) {
          <p class="mb-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        <div class="d-flex flex-wrap align-items-center gap-4">
          <button type="button" class="btn btn-secondary btn-sm" (click)="print()">
            {{ 'finance.invoice.print' | transloco }}
          </button>
          @if (detail.invoice.status === 'DRAFT') {
            <button
              type="button"
              class="btn btn-primary btn-sm"
              [disabled]="busy()"
              (click)="send()"
            >{{ 'finance.invoice.send' | transloco }}</button>
          }
          @if (detail.invoice.status !== 'CREDITED') {
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              [disabled]="busy()"
              (click)="credit()"
            >{{ 'finance.invoice.credit' | transloco }}</button>
          }
        </div>

        @if (detail.invoice.open > 0 && detail.invoice.status !== 'CREDITED') {
          <form class="mt-6 d-flex flex-wrap align-items-end gap-4" (ngSubmit)="pay()">
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.payment' | transloco }}</span>
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                [(ngModel)]="amount"
                class="form-control"
              />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.paidOn' | transloco }}</span>
              <input
                name="paidOn"
                type="date"
                [(ngModel)]="paidOn"
                class="form-control"
              />
            </label>
            <button
              type="submit"
              class="btn btn-primary btn-sm"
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
  private readonly router = inject(Router);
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

  /** Everything one write touches, in one place (see {@link writeDetail}). */
  private readonly screen: DetailScreen<InvoiceDetail> = {
    busy: this.busy,
    problem: this.problem,
    changed: this.changed,
    saved: () => this.toasts.show(this.transloco.translate('admin.saved')),
  };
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
    writeDetail(call, this.screen, () => {
      this.amount = 0;
    });
  }

  /** The page is the print layout, so printing is the browser's own print (D-12). */
  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'finance', 'invoices']);
  }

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
