import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../../core/api/admin-api.service';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { FinanceSaleRow, ManualSaleForm } from '../../core/api/finance.models';
import { fileSaver } from '../../core/download';
import { formatDate, formatMoney, formatNumber } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { IconComponent } from '../../ui/icon';
import { ModalComponent } from '../../ui/modal';
import { PagerComponent } from '../../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import {
  AdminBarComponent,
  AdminHeaderComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  listPage,
} from '../admin-ui';
import { FinancePeriodComponent, Period, isoDay, thisYear } from './period';

/**
 * The sales ledger (§9.5). A paid web order writes its own rows; a bookshop, an event or a
 * correction is entered here. Rows are never changed afterwards: a correction is a negative row.
 */
@Component({
  selector: 'soz-finance-sales-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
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
    FinancePeriodComponent,
  ],
  template: `
    <soz-admin-header [title]="'finance.nav.sales' | transloco" (refresh)="result.reload()">
      <button type="button" class="btn btn-secondary btn-sm" (click)="download()">
        <soz-icon [name]="'download'" [size]="16" />
        {{ 'finance.export' | transloco }}
      </button>
      <button type="button" class="btn btn-primary btn-sm" (click)="adding.set(true)">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'finance.sale.add' | transloco }}
      </button>
    </soz-admin-header>
    <p class="mt-3 measure opacity-80">{{ 'finance.sale.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [filters]="false" />

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <soz-admin-bar [title]="'finance.nav.sales' | transloco">
      <soz-admin-size
        [fieldId]="'sales-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <soz-finance-period
        [fieldId]="'sales'"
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
    } @else if (rows().length === 0) {
      <soz-empty-state
        class="mt-4 d-block"
        [title]="'finance.empty.title' | transloco"
        [description]="'finance.empty.description' | transloco"
      />
    } @else {
      <div class="table-card mt-4">
        <table class="soz-table w-100">
          <caption class="visually-hidden">{{ 'finance.nav.sales' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'finance.sale.date' | transloco }}</th>
              <th scope="col">{{ 'admin.book.title' | transloco }}</th>
              <th scope="col">{{ 'finance.sale.channel' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.copies' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.sale.gross' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.sale.net' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.items(); track row.id) {
              <tr>
                <td class="text-nowrap fs-sm">{{ date(row.soldOn) }}</td>
                <td>
                  <span class="d-block fw-medium">{{ row.bookTitle }}</span>
                  @if (row.orderNumber) {
                    <span class="d-block fs-sm opacity-70" dir="ltr">{{ row.orderNumber }}</span>
                  }
                </td>
                <td>
                  <span class="d-block fs-sm">{{ 'salesChannel.' + row.channel | transloco }}</span>
                  @if (row.correction) {
                    <span class="pill pill-wait">{{ 'finance.sale.correction' | transloco }}</span>
                  }
                </td>
                <td class="numeric text-end">{{ count(row.quantity) }}</td>
                <td class="numeric text-end">{{ money(row.grossAmount) }}</td>
                <td class="numeric text-end fw-semibold">{{ money(row.netAmount) }}</td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="3" class="text-start">{{ 'finance.total' | transloco }}</th>
              <td class="numeric text-end fw-bold">{{ count(copies()) }}</td>
              <td class="numeric text-end fw-bold">{{ money(gross()) }}</td>
              <td class="numeric text-end fw-bold">{{ money(net()) }}</td>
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
        [title]="'finance.sale.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="adding.set(false)"
      >
        <form id="sale-form" class="d-flex flex-column gap-4" (ngSubmit)="save()">
          <div class="d-grid gap-4 grid-md-2">
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.book.title' | transloco }}</span>
              <select name="bookId" class="form-select" [(ngModel)]="form.bookId">
                @for (book of books(); track book.id) {
                  <option [ngValue]="book.id">{{ book.title }}</option>
                }
              </select>
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.sale.channel' | transloco }}</span>
              <select name="channel" class="form-select" [(ngModel)]="form.channel">
                @for (channel of channels; track channel) {
                  <option [value]="channel">{{ 'salesChannel.' + channel | transloco }}</option>
                }
              </select>
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.sale.date' | transloco }}</span>
              <input name="soldOn" type="date" class="form-control" [(ngModel)]="form.soldOn" />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.copies' | transloco }}</span>
              <input name="quantity" type="number" class="form-control" [(ngModel)]="form.quantity" />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.sale.gross' | transloco }}</span>
              <input
                name="grossAmount"
                type="number"
                min="0"
                step="0.01"
                class="form-control"
                [(ngModel)]="form.grossAmount"
              />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.book.vatRate' | transloco }}</span>
              <input
                name="vatRate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                class="form-control"
                [(ngModel)]="form.vatRate"
              />
            </label>
          </div>
          <label class="d-flex align-items-start gap-3">
            <input
              name="correction"
              type="checkbox"
              class="form-check-input mt-1"
              [(ngModel)]="form.correction"
            />
            <span>
              <span class="fw-medium">{{ 'finance.sale.correction' | transloco }}</span>
              <span class="d-block fs-sm opacity-80">
                {{ 'finance.sale.correction.text' | transloco }}
              </span>
            </span>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.note' | transloco }}</span>
            <input name="note" class="form-control" [(ngModel)]="form.note" />
          </label>
        </form>
        <button
          modalFooter
          type="submit"
          form="sale-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving() || form.bookId === '' || form.quantity === 0"
        >{{ 'action.save' | transloco }}</button>
        <button modalFooter type="button" class="btn btn-quiet btn-sm" (click)="adding.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
      </soz-modal>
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
  protected readonly adding = signal(false);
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

  /** What the period came to. These tiles report only. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => [
    {
      key: 'copies',
      label: this.transloco.translate('finance.copies'),
      count: this.copies(),
      icon: 'book',
      tone: 'info',
    },
    {
      key: 'gross',
      label: this.transloco.translate('finance.sale.gross'),
      count: null,
      text: this.money(this.gross()),
      icon: 'bag',
      tone: 'wait',
    },
    {
      key: 'net',
      label: this.transloco.translate('finance.sale.net'),
      count: null,
      text: this.money(this.net()),
      icon: 'card',
      tone: 'ok',
    },
  ]);

  /** The table shows one page of the rows of the period. */
  protected readonly list = listPage(() => this.rows());

  protected form: ManualSaleForm = {
    bookId: '',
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
    this.list.reset();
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
          this.adding.set(false);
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

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
