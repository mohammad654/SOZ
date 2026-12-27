import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import { IconComponent, IconName } from '../../ui/icon';
import { ModalComponent } from '../../ui/modal';
import { PagerComponent } from '../../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import {
  AdminBarComponent,
  AdminHeaderComponent,
  AdminSearchComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  listPage,
} from '../admin-ui';
import { isoDay } from './period';

const STATUSES = ['DRAFT', 'SENT', 'PAID', 'CREDITED'];

const STATUS_ICONS: Record<string, IconName> = {
  DRAFT: 'edit',
  SENT: 'send',
  PAID: 'check-circle-fill',
  CREDITED: 'return',
};

const STATUS_TONES: Record<string, string> = {
  DRAFT: 'wait',
  SENT: 'info',
  PAID: 'ok',
  CREDITED: '',
};

/** Which ground an invoice state reads on, in the tiles and in the table. */
export function invoiceTone(status: string): string {
  return STATUS_TONES[status] ?? '';
}

/**
 * Invoices and what is still open (R7.3). A number is taken when the invoice is saved and runs
 * without a gap per year; a sent invoice is never edited but credited (§9.8).
 */
@Component({
  selector: 'soz-finance-invoices-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    IconComponent,
    ModalComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    AdminSizeComponent,
    PagerComponent,
    AdminSearchComponent,
  ],
  template: `
    <soz-admin-header [title]="'finance.nav.invoices' | transloco" (refresh)="result.reload()">
      <button type="button" class="btn btn-secondary btn-sm" (click)="download()">
        <soz-icon [name]="'download'" [size]="16" />
        {{ 'finance.export' | transloco }}
      </button>
      <button type="button" class="btn btn-primary btn-sm" (click)="adding.set(true)">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'finance.invoice.add' | transloco }}
      </button>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="status()" (picked)="pick($event)" />

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <soz-admin-bar [title]="'finance.nav.invoices' | transloco">
      <soz-admin-size
        [fieldId]="'invoice-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <soz-admin-search
        [fieldId]="'invoice-search'"
        [placeholder]="'finance.invoice.searchHint' | transloco"
        [(value)]="search"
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
    } @else if (shownRows().length === 0) {
      <soz-empty-state
        class="mt-4 d-block"
        [title]="'finance.empty.title' | transloco"
        [description]="'finance.empty.description' | transloco"
      />
    } @else {
      <div class="table-card mt-4">
        <table class="soz-table w-100">
          <caption class="visually-hidden">{{ 'finance.nav.invoices' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'finance.invoice.number' | transloco }}</th>
              <th scope="col">{{ 'finance.invoice.customer' | transloco }}</th>
              <th scope="col">{{ 'finance.invoice.issuedOn' | transloco }}</th>
              <th scope="col">{{ 'finance.invoice.status' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.invoice.total' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.invoice.open' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.items(); track row.id) {
              <tr>
                <td>
                  <a
                    [routerLink]="['/', language.code(), 'admin', 'finance', 'invoices', row.id]"
                    class="link fw-medium"
                    dir="ltr"
                  >{{ row.number }}</a>
                  <span class="d-block fs-sm opacity-70">
                    {{ 'invoiceType.' + row.type | transloco }}
                  </span>
                </td>
                <td class="fs-sm">{{ row.customerName }}</td>
                <td class="text-nowrap fs-sm">{{ date(row.issuedOn) }}</td>
                <td>
                  <span [class]="pill(row.status)">
                    {{ 'invoiceStatus.' + row.status | transloco }}
                  </span>
                </td>
                <td class="numeric text-end">{{ money(row.total) }}</td>
                <td class="numeric text-end fw-semibold">{{ money(row.open) }}</td>
                <td>
                  <span class="d-flex align-items-center justify-content-end gap-1">
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'finance', 'invoices', row.id]"
                      class="btn-icon btn-icon-info"
                      [attr.aria-label]="'finance.invoice.details' | transloco"
                      [title]="'finance.invoice.details' | transloco"
                    >
                      <soz-icon [name]="'eye'" [size]="20" />
                    </a>
                  </span>
                </td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="4" class="text-start">{{ 'finance.total' | transloco }}</th>
              <td class="numeric text-end fw-bold">{{ money(total()) }}</td>
              <td class="numeric text-end fw-bold">{{ money(openTotal()) }}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <soz-pager
        class="mt-8 d-block"
        [page]="list.page()"
        [totalPages]="list.totalPages()"
        [label]="'state.pager' | transloco"
        (goTo)="list.goTo($event)"
      />
    }

    @if (adding()) {
      <soz-modal
        [title]="'finance.invoice.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="adding.set(false)"
      >
        <form id="invoice-form" class="d-flex flex-column gap-4" (ngSubmit)="create()">
          <div class="d-grid gap-4 grid-md-2">
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.type' | transloco }}</span>
              <select name="type" class="form-select" [(ngModel)]="form.type">
                @for (value of types; track value) {
                  <option [value]="value">{{ 'invoiceType.' + value | transloco }}</option>
                }
              </select>
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.customer' | transloco }}</span>
              <input name="customerName" class="form-control" [(ngModel)]="form.customerName" />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.email' | transloco }}</span>
              <input
                name="customerEmail"
                type="email"
                dir="ltr"
                class="form-control"
                [(ngModel)]="form.customerEmail"
              />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.issuedOn' | transloco }}</span>
              <input name="issuedOn" type="date" class="form-control" [(ngModel)]="form.issuedOn" />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.dueOn' | transloco }}</span>
              <input name="dueOn" type="date" class="form-control" [(ngModel)]="form.dueOn" />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.invoice.address' | transloco }}</span>
              <textarea
                name="customerAddress"
                rows="3"
                class="form-control"
                [(ngModel)]="form.customerAddress"
              ></textarea>
            </label>
          </div>

          <p class="eyebrow mb-0">{{ 'finance.invoice.lines' | transloco }}</p>
          @for (line of form.lines; track $index) {
            <div class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-4">
              <label class="d-flex flex-column gap-1 col-span-md-2">
                <span class="form-label mb-0">{{ 'finance.invoice.description' | transloco }}</span>
                <input
                  [name]="'description' + $index"
                  class="form-control"
                  [(ngModel)]="line.description"
                />
              </label>
              <label class="d-flex flex-column gap-1">
                <span class="form-label mb-0">{{ 'finance.invoice.quantity' | transloco }}</span>
                <input
                  [name]="'quantity' + $index"
                  type="number"
                  min="0.01"
                  step="0.01"
                  class="form-control"
                  [(ngModel)]="line.quantity"
                />
              </label>
              <label class="d-flex flex-column gap-1">
                <span class="form-label mb-0">{{ 'finance.invoice.unitPrice' | transloco }}</span>
                <input
                  [name]="'unitPrice' + $index"
                  type="number"
                  min="0"
                  step="0.01"
                  class="form-control"
                  [(ngModel)]="line.unitPrice"
                />
              </label>
              <label class="d-flex flex-column gap-1">
                <span class="form-label mb-0">{{ 'admin.book.vatRate' | transloco }}</span>
                <input
                  [name]="'vatRate' + $index"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  class="form-control"
                  [(ngModel)]="line.vatRate"
                />
              </label>
            </div>
          }
          <div>
            <button type="button" class="btn btn-quiet btn-sm" (click)="addLine()">
              <soz-icon [name]="'plus'" [size]="16" />
              {{ 'finance.invoice.addLine' | transloco }}
            </button>
          </div>
        </form>
        <button
          modalFooter
          type="submit"
          form="invoice-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving() || form.customerName.trim() === ''"
        >{{ 'finance.invoice.save' | transloco }}</button>
        <button modalFooter type="button" class="btn btn-quiet btn-sm" (click)="adding.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class FinanceInvoicesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly saveFile = fileSaver();

  protected readonly types = ['SALE', 'ROYALTY'];
  /** '' for every invoice, or one of the four states. */
  protected readonly status = signal('');
  protected readonly search = signal('');
  protected readonly saving = signal(false);
  protected readonly adding = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** Every invoice, so the tiles can count the states and the table can filter without a call. */
  protected readonly result = load(() => this.api.invoices(null));

  private readonly rows = computed<readonly InvoiceRow[]>(() => this.result.data() ?? []);

  protected readonly shownRows = computed(() => {
    const status = this.status();
    const needle = this.search().trim().toLowerCase();
    return this.rows().filter((row) => {
      const matchesStatus = status === '' || row.status === status;
      const matchesSearch =
        needle === '' ||
        row.number.toLowerCase().includes(needle) ||
        row.customerName.toLowerCase().includes(needle);
      return matchesStatus && matchesSearch;
    });
  });

  protected readonly total = computed(() =>
    this.shownRows().reduce((sum, row) => sum + Number(row.total), 0),
  );
  protected readonly openTotal = computed(() =>
    this.shownRows().reduce((sum, row) => sum + Number(row.open), 0),
  );

  /** How many invoices stand in each state. A tile is the filter on that state. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'list',
        tone: 'primary',
      },
      ...STATUSES.map((status) => ({
        key: status,
        label: this.transloco.translate('invoiceStatus.' + status),
        count: rows.filter((row) => row.status === status).length,
        icon: STATUS_ICONS[status],
        tone: invoiceTone(status),
      })),
    ];
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.status.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows of the period. */
  protected readonly list = listPage(() => this.shownRows());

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
        this.adding.set(false);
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

  protected pill(status: string): string {
    const tone = invoiceTone(status);
    return tone === '' ? 'pill' : 'pill pill-' + tone;
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
