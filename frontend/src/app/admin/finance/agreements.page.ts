import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../../core/api/admin-api.service';
import { ApiError } from '../../core/api/api-error';
import { FinanceApiService } from '../../core/api/finance-api.service';
import { AgreementForm, AgreementRow } from '../../core/api/finance.models';
import { formatDate, formatMoney } from '../../core/i18n/format';
import { LanguageService } from '../../core/i18n/language.service';
import { load } from '../../core/load';
import { SeoService } from '../../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import { isoDay } from './period';

/**
 * The agreements with the writers (R7.1). Terms are never edited: an agreement gets an end date and
 * a new one starts the next day, so what was counted before stays counted (§9.6).
 */
@Component({
  selector: 'soz-finance-agreements-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'finance.nav.agreements' | transloco }}</h1>
    <p class="mt-3 max-w-prose opacity-80">{{ 'finance.agreement.intro' | transloco }}</p>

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
        <caption class="sr-only">{{ 'finance.nav.agreements' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.project.author' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.model' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'finance.advance' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'finance.agreement.period' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>{{ row.authorName }}</td>
              <td>{{ row.bookTitle }}</td>
              <td>
                {{ 'royaltyModel.' + row.model | transloco }}
                @if (row.share !== null) {
                  <span class="block text-sm opacity-70">{{ row.share }}%</span>
                }
                @if (row.amountPerCopy !== null) {
                  <span class="block text-sm opacity-70">{{ money(row.amountPerCopy) }}</span>
                }
              </td>
              <td class="numeric text-end">{{ money(row.advance) }}</td>
              <td>
                {{ date(row.startsOn) }} –
                {{ row.endsOn ? date(row.endsOn) : ('finance.agreement.open' | transloco) }}
              </td>
              <td class="text-end">
                @if (row.endsOn === null) {
                  <button type="button" class="min-h-[44px] underline" (click)="end(row.id)">
                    {{ 'finance.agreement.end' | transloco }}
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="save()">
        <h2>{{ 'finance.agreement.add' | transloco }}</h2>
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
            <span class="text-sm font-medium">{{ 'admin.book.title' | transloco }}</span>
            <select name="bookId" [(ngModel)]="form.bookId" class="min-h-[44px] border border-line px-3 py-2">
              @for (book of books(); track book.id) {
                <option [ngValue]="book.id">{{ book.title }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.model' | transloco }}</span>
            <select name="model" [(ngModel)]="form.model" class="min-h-[44px] border border-line px-3 py-2">
              @for (model of models; track model) {
                <option [value]="model">{{ 'royaltyModel.' + model | transloco }}</option>
              }
            </select>
          </label>
          @if (form.model === 'FIXED_PER_COPY') {
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'finance.agreement.amountPerCopy' | transloco }}</span>
              <input
                name="amountPerCopy"
                type="number"
                min="0"
                step="0.01"
                [(ngModel)]="form.amountPerCopy"
                class="min-h-[44px] border border-line px-3 py-2"
              />
            </label>
          } @else {
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'finance.agreement.share' | transloco }}</span>
              <input
                name="share"
                type="number"
                min="0"
                max="100"
                step="0.01"
                [(ngModel)]="form.share"
                class="min-h-[44px] border border-line px-3 py-2"
              />
            </label>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.advance' | transloco }}</span>
            <input
              name="advance"
              type="number"
              min="0"
              step="0.01"
              [(ngModel)]="form.advance"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'finance.agreement.startsOn' | transloco }}</span>
            <input
              name="startsOn"
              type="date"
              [(ngModel)]="form.startsOn"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'finance.note' | transloco }}</span>
          <textarea name="note" rows="2" [(ngModel)]="form.note" class="border border-line px-3 py-2"></textarea>
        </label>
        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
            [disabled]="saving() || form.authorId === 0 || form.bookId === 0"
          >{{ 'action.save' | transloco }}</button>
        </div>
      </form>
    }
  `,
})
export class FinanceAgreementsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(FinanceApiService);
  private readonly admin = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly models = ['PERCENT_OF_SALES', 'PERCENT_OF_PROFIT', 'FIXED_PER_COPY'];
  protected readonly rows = signal<readonly AgreementRow[]>([]);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly authors = load(() => this.admin.authors());
  private readonly bookList = load(() => this.admin.books(null, null, 0, null));
  protected readonly books = computed(() => this.bookList.data()?.items ?? []);
  protected readonly result = load(() => this.api.agreements(null, null));

  protected form: AgreementForm = {
    authorId: 0,
    bookId: 0,
    model: 'PERCENT_OF_SALES',
    share: 10,
    amountPerCopy: null,
    advance: 0,
    startsOn: isoDay(new Date()),
    endsOn: null,
    note: null,
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('finance.nav.agreements'),
        path: '/admin/finance/agreements',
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

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const body: AgreementForm = {
      ...this.form,
      share: this.form.model === 'FIXED_PER_COPY' ? null : this.form.share,
      amountPerCopy: this.form.model === 'FIXED_PER_COPY' ? this.form.amountPerCopy : null,
    };
    this.api.addAgreement(body).subscribe({
      next: () => {
        this.saving.set(false);
        this.result.reload();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected end(id: number): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.endAgreement(id, isoDay(new Date())).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
