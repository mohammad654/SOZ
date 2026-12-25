import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { ShippingForm, ShippingRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { COUNTRIES } from '../core/countries';
import { formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { IconComponent } from '../ui/icon';

/** Shipping rates per zone and weight. A rate still to be checked is marked, never guessed (§5.11). */
@Component({
  selector: 'soz-admin-shipping-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent, IconComponent],
  template: `
    <h1>{{ 'admin.nav.shipping' | transloco }}</h1>
    <p class="mt-3 max-w-prose opacity-80">{{ 'admin.shipping.intro' | transloco }}</p>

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
        <caption class="sr-only">{{ 'admin.nav.shipping' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.shipping.zone' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.shipping.countries' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.shipping.maxWeight' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.shipping.amount' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.shipping.deliveryDays' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td>
                {{ row.zone }}
                @if (row.toConfirm) {
                  <span class="block text-sm">{{ 'admin.shipping.toConfirm' | transloco }}</span>
                }
              </td>
              <td dir="ltr">{{ row.countries.join(', ') }}</td>
              <td class="numeric text-end">{{ row.maxWeightGrams }}</td>
              <td class="numeric text-end">{{ money(row.amount) }}</td>
              <td>{{ row.deliveryDays ?? '–' }}</td>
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
        <h2>{{ (editing() === null ? 'admin.shipping.add' : 'admin.shipping.edit') | transloco }}</h2>
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.shipping.zone' | transloco }}</span>
            <input name="zone" dir="ltr" [(ngModel)]="form.zone" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.shipping.countries' | transloco }}</span>
            <select
              name="countries"
              multiple
              size="6"
              [(ngModel)]="form.countries"
              class="border border-line px-3 py-2"
            >
              @for (code of countries; track code) {
                <option [value]="code">{{ 'country.' + code | transloco }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.shipping.maxWeight' | transloco }}</span>
            <input
              name="maxWeightGrams"
              type="number"
              min="1"
              [(ngModel)]="form.maxWeightGrams"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.shipping.amount' | transloco }}</span>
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
            <span class="text-sm font-medium">{{ 'admin.shipping.deliveryDays' | transloco }}</span>
            <input
              name="deliveryDays"
              [(ngModel)]="form.deliveryDays"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.shipping.sortOrder' | transloco }}</span>
            <input
              name="sortOrder"
              type="number"
              min="0"
              [(ngModel)]="form.sortOrder"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex items-center gap-3">
            <input name="toConfirm" type="checkbox" [(ngModel)]="form.toConfirm" class="size-5" />
            <span class="font-medium">{{ 'admin.shipping.toConfirm' | transloco }}</span>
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
export class AdminShippingPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly countries = COUNTRIES.map((item) => item.code);
  protected readonly result = load(() => this.api.shipping());
  protected readonly rows = signal<readonly ShippingRow[]>([]);
  protected readonly editing = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected form: ShippingForm = this.empty();

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.shipping'),
        path: '/admin/shipping',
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

  private empty(): ShippingForm {
    return {
      zone: '',
      countries: [],
      maxWeightGrams: 2000,
      amount: 0,
      deliveryDays: null,
      toConfirm: true,
      sortOrder: 0,
    };
  }

  protected edit(row: ShippingRow): void {
    this.editing.set(row.id);
    this.form = {
      zone: row.zone,
      countries: [...row.countries],
      maxWeightGrams: row.maxWeightGrams,
      amount: row.amount,
      deliveryDays: row.deliveryDays,
      toConfirm: row.toConfirm,
      sortOrder: row.sortOrder,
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
    const call = id === null ? this.api.createShipping(this.form) : this.api.updateShipping(id, this.form);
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

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }
}
