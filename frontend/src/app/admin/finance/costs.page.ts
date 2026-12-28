import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../../core/api/admin-api.service';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { CostForm, FinanceCostRow } from '../../core/api/finance.models';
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
  listPage,
} from '../admin-ui';
import { FinancePeriodComponent, Period, isoDay, thisYear } from './period';

/** Costs per book and per project (R7.2), and the export the bookkeeper asks for (R7.5). */
@Component({
  selector: 'soz-finance-costs-page',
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
    <soz-admin-header [title]="'finance.nav.costs' | transloco" (refresh)="result.reload()">
      <button type="button" class="btn btn-secondary btn-sm" (click)="download()">
        <soz-icon [name]="'download'" [size]="16" />
        {{ 'finance.export' | transloco }}
      </button>
      <button type="button" class="btn btn-primary btn-sm" (click)="adding.set(true)">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'finance.cost.add' | transloco }}
      </button>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [filters]="false" />

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <soz-admin-bar [title]="'finance.nav.costs' | transloco">
      <soz-admin-size
        [fieldId]="'costs-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <soz-finance-period
        [fieldId]="'costs'"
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
          <caption class="visually-hidden">{{ 'finance.nav.costs' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'finance.cost.date' | transloco }}</th>
              <th scope="col">{{ 'finance.cost.belongsTo' | transloco }}</th>
              <th scope="col">{{ 'finance.cost.description' | transloco }}</th>
              <th scope="col">{{ 'finance.cost.category' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.cost.amount' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.items(); track row.id) {
              <tr>
                <td class="text-nowrap fs-sm">{{ date(row.incurredOn) }}</td>
                <td class="fs-sm">{{ row.bookTitle ?? row.projectTitle ?? '–' }}</td>
                <td>
                  <span class="d-block fw-medium">{{ row.description }}</span>
                  @if (row.supplier) {
                    <span class="d-block fs-sm opacity-70">{{ row.supplier }}</span>
                  }
                </td>
                <td class="fs-sm">{{ 'costCategory.' + row.category | transloco }}</td>
                <td class="numeric text-end fw-semibold">{{ money(row.amount) }}</td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="4" class="text-start">{{ 'finance.total' | transloco }}</th>
              <td class="numeric text-end fw-bold">{{ money(total()) }}</td>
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
        [title]="'finance.cost.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="adding.set(false)"
      >
        <form id="cost-form" class="d-grid gap-4 grid-md-2" (ngSubmit)="save()">
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.title' | transloco }}</span>
            <select name="bookId" class="form-select" [(ngModel)]="form.bookId">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (book of books(); track book.id) {
                <option [ngValue]="book.id">{{ book.title }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.nav.projects' | transloco }}</span>
            <select name="projectId" class="form-select" [(ngModel)]="form.projectId">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (project of projects.data() ?? []; track project.id) {
                <option [ngValue]="project.id">{{ project.title }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.cost.description' | transloco }}</span>
            <input name="description" class="form-control" [(ngModel)]="form.description" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.cost.category' | transloco }}</span>
            <select name="category" class="form-select" [(ngModel)]="form.category">
              @for (category of categories; track category) {
                <option [value]="category">{{ 'costCategory.' + category | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.cost.amount' | transloco }}</span>
            <input
              name="amount"
              type="number"
              min="0"
              step="0.01"
              class="form-control"
              [(ngModel)]="form.amount"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.cost.vat' | transloco }}</span>
            <input
              name="vatAmount"
              type="number"
              min="0"
              step="0.01"
              class="form-control"
              [(ngModel)]="form.vatAmount"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.cost.supplier' | transloco }}</span>
            <input name="supplier" class="form-control" [(ngModel)]="form.supplier" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.cost.date' | transloco }}</span>
            <input name="incurredOn" type="date" class="form-control" [(ngModel)]="form.incurredOn" />
          </label>
        </form>
        <button
          modalFooter
          type="submit"
          form="cost-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving() || form.description.trim() === ''"
        >{{ 'action.save' | transloco }}</button>
        <button modalFooter type="button" class="btn btn-quiet btn-sm" (click)="adding.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class FinanceCostsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly admin = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);
  private readonly saveFile = fileSaver();

  protected readonly categories = [
    'EDITING',
    'DESIGN',
    'PRINTING',
    'ISBN',
    'PROMOTION',
    'TRANSLATION',
    'DISTRIBUTION',
    'OTHER',
  ];

  protected draft: Period = thisYear();
  private readonly period = signal<Period>({ ...this.draft });
  protected readonly rows = signal<readonly FinanceCostRow[]>([]);
  protected readonly saving = signal(false);
  protected readonly adding = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly projects = load(() => this.admin.projects(null));
  private readonly bookList = load(() => this.admin.books(null, null, 0, null));
  protected readonly books = computed(() => this.bookList.data()?.items ?? []);
  protected readonly result = load(() =>
    this.api.costs(this.period().from, this.period().to, null),
  );
  protected readonly total = computed(() =>
    this.rows().reduce((sum, row) => sum + Number(row.amount), 0),
  );
  private readonly vat = computed(() =>
    this.rows().reduce((sum, row) => sum + Number(row.vatAmount), 0),
  );

  /** What the period cost. These tiles report only. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => [
    {
      key: 'entries',
      label: this.transloco.translate('finance.cost.entries'),
      count: this.rows().length,
      icon: 'list',
      tone: 'info',
    },
    {
      key: 'total',
      label: this.transloco.translate('finance.total'),
      count: null,
      text: this.money(this.total()),
      icon: 'card',
      tone: 'wait',
    },
    {
      key: 'vat',
      label: this.transloco.translate('finance.cost.vat'),
      count: null,
      text: this.money(this.vat()),
      icon: 'hash',
      tone: '',
    },
  ]);

  /** The table shows one page of the rows of the period. */
  protected readonly list = listPage(() => this.rows());

  protected form: CostForm = {
    bookId: null,
    projectId: null,
    description: '',
    category: 'PRINTING',
    amount: 0,
    vatAmount: 0,
    supplier: null,
    incurredOn: isoDay(new Date()),
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.costs'),
        path: '/admin/finance/costs',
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
    // A cost always belongs to a book or to a project; the server refuses one that belongs to
    // neither, and only names the field in the body, so the rule is said here.
    if (this.form.bookId === null && this.form.projectId === null) {
      this.problem.set('finance.cost.needTarget');
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.addCost(this.form, this.period().from, this.period().to).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
        this.adding.set(false);
        this.form = { ...this.form, description: '', amount: 0, vatAmount: 0, supplier: null };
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
    this.api.exportCosts(period.from, period.to).subscribe({
      next: (blob) => this.saveFile(blob, `soz-costs-${period.from}-${period.to}.csv`),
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
