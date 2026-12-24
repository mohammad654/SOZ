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
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { Period, isoDay, thisYear } from './period';

/** Costs per book and per project (R7.2), and the export the bookkeeper asks for (R7.5). */
@Component({
  selector: 'soz-finance-costs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'finance.nav.costs' | transloco }}</h1>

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
        <caption class="sr-only">{{ 'finance.nav.costs' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'finance.cost.date' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.cost.belongsTo' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.cost.description' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.cost.category' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.cost.amount' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ date(row.incurredOn) }}</td>
              <td>{{ row.bookTitle ?? row.projectTitle ?? '–' }}</td>
              <td>
                {{ row.description }}
                @if (row.supplier) {
                  <span class="block text-sm opacity-70">{{ row.supplier }}</span>
                }
              </td>
              <td>{{ 'costCategory.' + row.category | transloco }}</td>
              <td class="numeric text-end">{{ money(row.amount) }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colspan="4" class="text-start">{{ 'finance.total' | transloco }}</th>
            <td class="numeric text-end font-bold">{{ money(total()) }}</td>
          </tr>
        </tfoot>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="save()">
        <h2>{{ 'finance.cost.add' | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.book.title' | transloco }}</span>
            <select name="bookId" [(ngModel)]="form.bookId" class="min-h-[44px] border border-line px-3 py-2">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (book of books(); track book.id) {
                <option [ngValue]="book.id">{{ book.title }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.nav.projects' | transloco }}</span>
            <select name="projectId" [(ngModel)]="form.projectId" class="min-h-[44px] border border-line px-3 py-2">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (project of projects.data() ?? []; track project.id) {
                <option [ngValue]="project.id">{{ project.title }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.cost.description' | transloco }}</span>
            <input
              name="description"
              [(ngModel)]="form.description"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.cost.category' | transloco }}</span>
            <select name="category" [(ngModel)]="form.category" class="min-h-[44px] border border-line px-3 py-2">
              @for (category of categories; track category) {
                <option [value]="category">{{ 'costCategory.' + category | transloco }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.cost.amount' | transloco }}</span>
            <input
              name="amount"
              type="number"
              min="0"
              step="0.01"
              [(ngModel)]="form.amount"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.cost.vat' | transloco }}</span>
            <input
              name="vatAmount"
              type="number"
              min="0"
              step="0.01"
              [(ngModel)]="form.vatAmount"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.cost.supplier' | transloco }}</span>
            <input name="supplier" [(ngModel)]="form.supplier" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.cost.date' | transloco }}</span>
            <input
              name="incurredOn"
              type="date"
              [(ngModel)]="form.incurredOn"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
        </div>
        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
            [disabled]="saving() || form.description.trim() === ''"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>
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
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.addCost(this.form, this.period().from, this.period().to).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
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
