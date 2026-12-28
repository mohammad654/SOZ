import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../../core/api/admin-api.service';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { PayoutForm, PayoutRow } from '../../core/api/finance.models';
import { fileSaver } from '../../core/download';
import { formatDate, formatMoney } from '../../core/i18n/format';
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
  initialsOf,
  listPage,
} from '../admin-ui';
import { FinancePeriodComponent, Period, isoDay, thisYear } from './period';

/** What every writer is owed, and the payments that have gone out (R7.3, R7.4). */
@Component({
  selector: 'soz-finance-payouts-page',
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
    <soz-admin-header [title]="'finance.nav.payouts' | transloco" (refresh)="refresh()">
      <button type="button" class="btn btn-secondary btn-sm" (click)="download()">
        <soz-icon [name]="'download'" [size]="16" />
        {{ 'finance.export' | transloco }}
      </button>
      <button type="button" class="btn btn-primary btn-sm" (click)="adding.set(true)">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'finance.payout.add' | transloco }}
      </button>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [filters]="false" />

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <soz-admin-bar [title]="'finance.owed' | transloco">
      <soz-admin-size
        [fieldId]="'owed-size'"
        [value]="owedList.size()"
        (valueChange)="owedList.setSize($event)"
      />
    </soz-admin-bar>

    @if (owed.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (owed.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="owed.reload()"
      />
    } @else if ((owed.data() ?? []).length === 0) {
      <soz-empty-state
        class="mt-4 d-block"
        [title]="'finance.empty.title' | transloco"
        [description]="'finance.empty.description' | transloco"
      />
    } @else {
      <div class="table-card mt-4">
        <table class="soz-table w-100">
          <caption class="visually-hidden">{{ 'finance.owed' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'admin.project.author' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.earned' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.advance' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.paidOut' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.owed' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of owedList.items(); track row.authorId) {
              <tr>
                <td>
                  <span class="d-flex align-items-center gap-2 min-w-0">
                    <span class="avatar" aria-hidden="true">{{ initials(row.authorName) }}</span>
                    <span class="min-w-0 text-truncate fw-medium">{{ row.authorName }}</span>
                  </span>
                </td>
                <td class="numeric text-end">{{ money(row.earned) }}</td>
                <td class="numeric text-end">{{ money(row.advances) }}</td>
                <td class="numeric text-end">{{ money(row.paidOut) }}</td>
                <td class="numeric text-end fw-bold">{{ money(row.owed) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <soz-pager
        class="mt-8 d-block"
        [page]="owedList.page()"
        [totalPages]="owedList.totalPages()"
        [label]="'state.pager' | transloco"
        (goTo)="owedList.goTo($event)"
      />
    }

    <soz-admin-bar [title]="'finance.payout.history' | transloco">
      <soz-admin-size
        [fieldId]="'payout-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <soz-finance-period
        [fieldId]="'payouts'"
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
          <caption class="visually-hidden">{{ 'finance.payout.history' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'finance.payout.date' | transloco }}</th>
              <th scope="col">{{ 'admin.project.author' | transloco }}</th>
              <th scope="col">{{ 'admin.book.title' | transloco }}</th>
              <th scope="col">{{ 'finance.payout.method' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.payout.amount' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.items(); track row.id) {
              <tr>
                <td class="text-nowrap fs-sm">{{ date(row.paidOn) }}</td>
                <td>
                  <span class="d-flex align-items-center gap-2 min-w-0">
                    <span class="avatar" aria-hidden="true">{{ initials(row.authorName) }}</span>
                    <span class="min-w-0 text-truncate fw-medium">{{ row.authorName }}</span>
                  </span>
                </td>
                <td class="fs-sm">{{ row.bookTitle ?? '–' }}</td>
                <td>
                  <span class="d-block fs-sm">{{ row.method ?? '–' }}</span>
                  @if (row.reference) {
                    <span class="d-block fs-sm opacity-70" dir="ltr">{{ row.reference }}</span>
                  }
                </td>
                <td class="numeric text-end fw-semibold">{{ money(row.amount) }}</td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="4" class="text-start">{{ 'finance.total' | transloco }}</th>
              <td class="numeric text-end fw-bold">{{ money(paidInPeriod()) }}</td>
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
        [title]="'finance.payout.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="adding.set(false)"
      >
        <form id="payout-form" class="d-grid gap-4 grid-md-2" (ngSubmit)="save()">
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.project.author' | transloco }}</span>
            <select name="authorId" class="form-select" [(ngModel)]="form.authorId">
              @for (author of authors.data() ?? []; track author.id) {
                <option [ngValue]="author.id">{{ author.name }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.payout.amount' | transloco }}</span>
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              class="form-control"
              [(ngModel)]="form.amount"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.payout.date' | transloco }}</span>
            <input name="paidOn" type="date" class="form-control" [(ngModel)]="form.paidOn" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.payout.method' | transloco }}</span>
            <input name="method" class="form-control" [(ngModel)]="form.method" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.payout.reference' | transloco }}</span>
            <input name="reference" dir="ltr" class="form-control" [(ngModel)]="form.reference" />
          </label>
        </form>
        <button
          modalFooter
          type="submit"
          form="payout-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving() || form.authorId === '' || form.amount <= 0"
        >{{ 'action.save' | transloco }}</button>
        <button modalFooter type="button" class="btn btn-quiet btn-sm" (click)="adding.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class FinancePayoutsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly admin = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly saveFile = fileSaver();

  protected draft: Period = thisYear();
  private readonly period = signal<Period>({ ...this.draft });
  private readonly today = isoDay(new Date());
  protected readonly rows = signal<readonly PayoutRow[]>([]);
  protected readonly saving = signal(false);
  protected readonly adding = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly authors = load(() => this.admin.authors());
  protected readonly owed = load(() => this.api.authorsOwed(this.today));
  protected readonly result = load(() =>
    this.api.payouts(this.period().from, this.period().to, null),
  );

  protected readonly paidInPeriod = computed(() =>
    this.rows().reduce((sum, row) => sum + Number(row.amount), 0),
  );

  /** What is still owed, what has gone out, and to how many writers. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const owed = this.owed.data() ?? [];
    return [
      {
        key: 'authors',
        label: this.transloco.translate('admin.nav.authors'),
        count: owed.length,
        icon: 'feather',
        tone: 'info',
      },
      {
        key: 'owed',
        label: this.transloco.translate('finance.owed'),
        count: null,
        text: this.money(owed.reduce((sum, row) => sum + Number(row.owed), 0)),
        icon: 'clock',
        tone: 'wait',
      },
      {
        key: 'paid',
        label: this.transloco.translate('finance.paidOut'),
        count: null,
        text: this.money(this.paidInPeriod()),
        icon: 'check-circle-fill',
        tone: 'ok',
      },
    ];
  });

  /** Both tables show one page at a time. */
  protected readonly owedList = listPage(() => this.owed.data() ?? []);
  protected readonly list = listPage(() => this.rows());

  protected form: PayoutForm = {
    authorId: '',
    bookId: null,
    amount: 0,
    paidOn: this.today,
    method: null,
    reference: null,
    note: null,
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.payouts'),
        path: '/admin/finance/payouts',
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

  protected refresh(): void {
    this.owed.reload();
    this.result.reload();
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
    this.api.addPayout(this.form, this.period().from, this.period().to).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
        this.adding.set(false);
        this.form = { ...this.form, amount: 0, reference: null };
        this.owed.reload();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected download(): void {
    this.api.exportRoyalties(this.today).subscribe({
      next: (blob) => this.saveFile(blob, `soz-royalties-${this.today}.csv`),
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
