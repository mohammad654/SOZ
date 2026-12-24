import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { StockMovementRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** Stock per book, and the movement that is the only way a number here changes (§13). */
@Component({
  selector: 'soz-admin-stock-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'admin.nav.stock' | transloco }}</h1>
    <p class="mt-3 max-w-prose opacity-80">{{ 'admin.stock.intro' | transloco }}</p>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    @if (stock.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (stock.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="stock.reload()"
      />
    } @else {
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'admin.nav.stock' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.book.status' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.book.stock' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of stock.data() ?? []; track row.bookId) {
            <tr>
              <td>{{ row.title }}</td>
              <td>{{ 'bookStatus.' + row.status | transloco }}</td>
              <td class="numeric text-end" [class.font-bold]="row.stock < lowStock">
                {{ row.stock }}
                @if (row.stock < lowStock) {
                  <span class="ms-2 text-sm font-normal">{{ 'admin.stock.low' | transloco }}</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="move()">
        <h2>{{ 'admin.stock.move' | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.book.title' | transloco }}</span>
            <select name="bookId" [(ngModel)]="bookId" class="min-h-[44px] border border-line px-3 py-2">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (row of stock.data() ?? []; track row.bookId) {
                <option [ngValue]="row.bookId">{{ row.title }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.stock.quantity' | transloco }}</span>
            <input
              name="quantity"
              type="number"
              [(ngModel)]="quantity"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.stock.reason' | transloco }}</span>
            <select name="reason" [(ngModel)]="reason" class="min-h-[44px] border border-line px-3 py-2">
              @for (value of reasons; track value) {
                <option [value]="value">{{ 'stockReason.' + value | transloco }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.stock.note' | transloco }}</span>
            <input name="note" [(ngModel)]="note" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
        </div>
        <div>
          <button
            type="submit"
            class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
            [disabled]="saving() || bookId === null"
          >{{ 'admin.stock.save' | transloco }}</button>
        </div>
      </form>

      <h2 class="mt-12">{{ 'admin.stock.history' | transloco }}</h2>
      <table class="soz-table mt-4 w-full">
        <caption class="sr-only">{{ 'admin.stock.history' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.stock.when' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.stock.quantity' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.stock.reason' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.stock.by' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of movements(); track row.id) {
            <tr>
              <td>{{ moment(row.createdAt) }}</td>
              <td>{{ row.title }}</td>
              <td class="numeric text-end">{{ row.quantity > 0 ? '+' + row.quantity : row.quantity }}</td>
              <td>
                {{ 'stockReason.' + row.reason | transloco }}
                @if (row.note) {
                  <span class="block text-sm opacity-70">{{ row.note }}</span>
                }
              </td>
              <td dir="ltr">{{ row.by ?? '-' }}</td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminStockPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  /** The same threshold the dashboard uses to call a book low in stock. */
  protected readonly lowStock = 5;
  protected readonly reasons = ['PRINT_RUN', 'RETURN', 'CORRECTION', 'DAMAGE', 'GIFT', 'INITIAL'];
  protected readonly stock = load(() => this.api.stock());
  private readonly history = load(() => this.api.movements());
  private readonly fresh = signal<readonly StockMovementRow[] | null>(null);
  protected readonly movements = computed(() => this.fresh() ?? this.history.data() ?? []);

  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected bookId: number | null = null;
  protected quantity = 0;
  protected reason = 'PRINT_RUN';
  protected note = '';

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.stock'), path: '/admin/stock', noindex: true },
      this.language.code(),
    );
  }

  protected move(): void {
    const bookId = this.bookId;
    if (bookId === null || this.saving() || this.quantity === 0) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api
      .moveStock({
        bookId,
        quantity: this.quantity,
        reason: this.reason,
        note: this.note.trim() === '' ? null : this.note.trim(),
      })
      .subscribe({
        next: (rows) => {
          this.fresh.set(rows);
          this.quantity = 0;
          this.note = '';
          this.saving.set(false);
          this.stock.reload();
          this.toasts.show(this.transloco.translate('admin.saved'));
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.saving.set(false);
        },
      });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
