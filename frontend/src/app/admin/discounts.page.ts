import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { DiscountForm, DiscountRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { IconComponent } from '../ui/icon';

/** Discount codes. A fixed-price book never joins a discount (D-09), which the server enforces. */
@Component({
  selector: 'soz-admin-discounts-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent, IconComponent],
  template: `
    <h1>{{ 'admin.nav.discounts' | transloco }}</h1>
    <p class="mt-3 max-w-prose opacity-80">{{ 'admin.discount.intro' | transloco }}</p>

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
        <caption class="sr-only">{{ 'admin.nav.discounts' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.discount.code' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.discount.percentage' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.discount.period' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.discount.used' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.discount.active' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td dir="ltr">{{ row.code }}</td>
              <td class="numeric text-end">{{ row.percentage }}%</td>
              <td>{{ date(row.startsOn) }} – {{ date(row.endsOn) }}</td>
              <td class="numeric text-end">
                {{ row.usedCount }}@if (row.maxUses !== null) {<span> / {{ row.maxUses }}</span>}
              </td>
              <td>{{ (row.active ? 'admin.yes' : 'admin.no') | transloco }}</td>
              <td class="text-end">
                <button type="button" class="link min-h-[44px]" (click)="edit(row)">
                  <soz-icon name="edit" [size]="16" />
                  {{ 'action.edit' | transloco }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="save()">
        <h2>{{ (editing() === null ? 'admin.discount.add' : 'admin.discount.edit') | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.discount.code' | transloco }}</span>
            <input name="code" dir="ltr" [(ngModel)]="form.code" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.discount.percentage' | transloco }}</span>
            <input
              name="percentage"
              type="number"
              min="1"
              max="100"
              step="0.01"
              [(ngModel)]="form.percentage"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.discount.startsOn' | transloco }}</span>
            <input
              name="startsOn"
              type="date"
              [(ngModel)]="form.startsOn"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.discount.endsOn' | transloco }}</span>
            <input
              name="endsOn"
              type="date"
              [(ngModel)]="form.endsOn"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.discount.maxUses' | transloco }}</span>
            <input
              name="maxUses"
              type="number"
              min="1"
              [(ngModel)]="form.maxUses"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex items-center gap-3 md:mt-7">
            <input name="active" type="checkbox" [(ngModel)]="form.active" class="size-5" />
            <span class="font-medium">{{ 'admin.discount.active' | transloco }}</span>
          </label>
        </div>
        <div class="flex flex-wrap items-center gap-4">
          <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper" [disabled]="saving()">
            {{ 'action.save' | transloco }}
          </button>
          @if (editing() !== null) {
            <button type="button" class="link min-h-[44px]" (click)="reset()">
              {{ 'action.cancel' | transloco }}
            </button>
          }
        </div>
      </form>
    }
  `,
})
export class AdminDiscountsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly result = load(() => this.api.discounts());
  protected readonly rows = signal<readonly DiscountRow[]>([]);
  protected readonly editing = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected form: DiscountForm = this.empty();

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.discounts'),
        path: '/admin/discounts',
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

  private empty(): DiscountForm {
    return { code: '', percentage: 10, startsOn: null, endsOn: null, maxUses: null, active: true };
  }

  protected edit(row: DiscountRow): void {
    this.editing.set(row.id);
    this.form = {
      code: row.code,
      percentage: row.percentage,
      startsOn: row.startsOn,
      endsOn: row.endsOn,
      maxUses: row.maxUses,
      active: row.active,
    };
  }

  protected reset(): void {
    this.editing.set(null);
    this.form = this.empty();
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const id = this.editing();
    const call = id === null ? this.api.createDiscount(this.form) : this.api.updateDiscount(id, this.form);
    call.subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
        this.reset();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected date(value: string | null): string {
    return value === null ? '–' : formatDate(value, this.language.locale());
  }
}
