import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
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
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { Period, isoDay, thisYear } from './period';

/** What every writer is owed, and the payments that have gone out (R7.3, R7.4). */
@Component({
  selector: 'soz-finance-payouts-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'finance.nav.payouts' | transloco }}</h1>

    <div class="mt-6 flex flex-wrap items-end gap-4">
      <button type="button" class="min-h-[44px] border border-ink px-5 py-2" (click)="download()">
        {{ 'finance.export' | transloco }}
      </button>
    </div>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <h2 class="mt-10">{{ 'finance.owed' | transloco }}</h2>
    @if (owed.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (owed.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="owed.reload()"
      />
    } @else {
      <table class="soz-table mt-4 w-full">
        <caption class="sr-only">{{ 'finance.owed' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.project.author' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.earned' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.advance' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.paidOut' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.owed' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of owed.data() ?? []; track row.authorId) {
            <tr>
              <td>{{ row.authorName }}</td>
              <td class="numeric text-end">{{ money(row.earned) }}</td>
              <td class="numeric text-end">{{ money(row.advances) }}</td>
              <td class="numeric text-end">{{ money(row.paidOut) }}</td>
              <td class="numeric text-end font-bold">{{ money(row.owed) }}</td>
            </tr>
          }
        </tbody>
      </table>
    }

    <h2 class="mt-12">{{ 'finance.payout.history' | transloco }}</h2>
    <form class="mt-4 flex flex-wrap items-end gap-4" (ngSubmit)="apply()">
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
    </form>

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
      <table class="soz-table mt-4 w-full">
        <caption class="sr-only">{{ 'finance.payout.history' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'finance.payout.date' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.project.author' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.payout.method' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.payout.amount' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ date(row.paidOn) }}</td>
              <td>{{ row.authorName }}</td>
              <td>{{ row.bookTitle ?? '–' }}</td>
              <td>
                {{ row.method ?? '–' }}
                @if (row.reference) {
                  <span class="block text-sm opacity-70" dir="ltr">{{ row.reference }}</span>
                }
              </td>
              <td class="numeric text-end">{{ money(row.amount) }}</td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="save()">
        <h2>{{ 'finance.payout.add' | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.project.author' | transloco }}</span>
            <select name="authorId" [(ngModel)]="form.authorId" class="min-h-[44px] border border-line px-3 py-2">
              @for (author of authors.data() ?? []; track author.id) {
                <option [ngValue]="author.id">{{ author.name }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.payout.amount' | transloco }}</span>
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              [(ngModel)]="form.amount"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.payout.date' | transloco }}</span>
            <input
              name="paidOn"
              type="date"
              [(ngModel)]="form.paidOn"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.payout.method' | transloco }}</span>
            <input name="method" [(ngModel)]="form.method" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.payout.reference' | transloco }}</span>
            <input
              name="reference"
              dir="ltr"
              [(ngModel)]="form.reference"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
        </div>
        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
            [disabled]="saving() || form.authorId === 0 || form.amount <= 0"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>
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
  protected readonly problem = signal<string | null>(null);

  protected readonly authors = load(() => this.admin.authors());
  protected readonly owed = load(() => this.api.authorsOwed(this.today));
  protected readonly result = load(() =>
    this.api.payouts(this.period().from, this.period().to, null),
  );

  protected form: PayoutForm = {
    authorId: 0,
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
    this.api.addPayout(this.form, this.period().from, this.period().to).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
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

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
