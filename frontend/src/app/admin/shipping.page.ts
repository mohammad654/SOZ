import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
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
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import {
  AdminBarComponent,
  AdminHeaderComponent,
  AdminSearchComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  listPage,
} from './admin-ui';

/** Shipping rates per zone and weight. A rate still to be checked is marked, never guessed (§5.11). */
@Component({
  selector: 'soz-admin-shipping-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    IconComponent,
    ModalComponent,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NumberPipe,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    AdminSizeComponent,
    PagerComponent,
    AdminSearchComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.shipping' | transloco" (refresh)="refresh()">
      <button type="button" class="btn btn-primary btn-sm" (click)="add()">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.shipping.add' | transloco }}
      </button>
    </soz-admin-header>
    <p class="mt-3 measure opacity-80">{{ 'admin.shipping.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.shipping.table' | transloco">
      <soz-admin-size
        [fieldId]="'rate-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'shipping-search'"
          [placeholder]="'admin.shipping.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || filter() !== '') {
          <button type="button" class="btn btn-quiet btn-sm" (click)="clear()">
            {{ 'admin.filter.clear' | transloco }}
          </button>
        }
      </form>
    </soz-admin-bar>

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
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
    } @else if (shownRows(); as rates) {
      @if (rates.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.shipping.empty.title' | transloco"
          [description]="'admin.shipping.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.shipping' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.shipping.zone' | transloco }}</th>
                <th scope="col">{{ 'admin.shipping.countries' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.shipping.maxWeight' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.shipping.amount' | transloco }}</th>
                <th scope="col">{{ 'admin.shipping.deliveryDays' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <span class="d-block fw-semibold" dir="ltr">{{ row.zone }}</span>
                    @if (row.toConfirm) {
                      <soz-status
                        [label]="'admin.shipping.toConfirm' | transloco"
                        [tone]="'wait'"
                      />
                    }
                  </td>
                  <td class="fs-sm" dir="ltr">{{ row.countries.join(', ') }}</td>
                  <td class="numeric text-end">{{ row.maxWeightGrams | num }}</td>
                  <td class="numeric text-end fw-semibold">{{ money(row.amount) }}</td>
                  <td class="fs-sm">{{ row.deliveryDays ?? '—' }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.shipping.details' | transloco"
                        [title]="'admin.shipping.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                        (click)="edit(row)"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </button>
                    </span>
                  </td>
                </tr>
              }
            </tbody>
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
    }

    @if (shown(); as row) {
      <soz-modal
        [title]="'admin.shipping.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.shipping.zone' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold" dir="ltr">{{ row.zone }}</span>
          </span>
          @if (row.toConfirm) {
            <soz-status [label]="'admin.shipping.toConfirm' | transloco" [tone]="'wait'" />
          }
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.shipping.amount' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl fw-semibold">{{ money(row.amount) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.shipping.maxWeight' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">{{ row.maxWeightGrams | num }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.shipping.countries' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">{{ row.countries.join(', ') }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.shipping.deliveryDays' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ row.deliveryDays ?? '—' }}</dd>
          </div>
        </dl>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="edit(row)">
          {{ 'admin.shipping.edit' | transloco }}
        </button>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- A rate is made and changed on one sheet, because it carries a list of countries. -->
    @if (open()) {
      <soz-modal
        [title]="(editing() === null ? 'admin.shipping.add' : 'admin.shipping.edit') | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="close()"
      >
        <form id="shipping-form" (ngSubmit)="save()">
          <div class="row g-3">
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="shipping-zone">
                {{ 'admin.shipping.zone' | transloco }}
              </label>
              <input
                id="shipping-zone"
                name="zone"
                class="form-control"
                dir="ltr"
                [(ngModel)]="form.zone"
              />
            </div>
            <div class="col-12 col-md-6">
              <span class="form-label fs-sm fw-medium d-block">
                {{ 'admin.shipping.countries' | transloco }}
              </span>
              <div class="d-flex flex-wrap gap-3">
                @for (code of countries; track code) {
                  <div class="form-check">
                    <input
                      id="shipping-country-{{ code }}"
                      type="checkbox"
                      class="form-check-input"
                      [checked]="form.countries.includes(code)"
                      (change)="toggleCountry(code)"
                    />
                    <label class="form-check-label fs-sm" for="shipping-country-{{ code }}">
                      {{ 'country.' + code | transloco }}
                    </label>
                  </div>
                }
              </div>
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="shipping-weight">
                {{ 'admin.shipping.maxWeight' | transloco }}
              </label>
              <input
                id="shipping-weight"
                name="maxWeightGrams"
                type="number"
                min="1"
                class="form-control"
                [(ngModel)]="form.maxWeightGrams"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="shipping-amount">
                {{ 'admin.shipping.amount' | transloco }}
              </label>
              <input
                id="shipping-amount"
                name="amount"
                type="number"
                min="0"
                step="0.01"
                class="form-control"
                [(ngModel)]="form.amount"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="shipping-days">
                {{ 'admin.shipping.deliveryDays' | transloco }}
              </label>
              <input
                id="shipping-days"
                name="deliveryDays"
                class="form-control"
                [(ngModel)]="form.deliveryDays"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="shipping-order">
                {{ 'admin.shipping.sortOrder' | transloco }}
              </label>
              <input
                id="shipping-order"
                name="sortOrder"
                type="number"
                min="0"
                class="form-control"
                [(ngModel)]="form.sortOrder"
              />
            </div>
            <div class="col-12">
              <div class="form-check">
                <input
                  id="shipping-confirm"
                  name="toConfirm"
                  type="checkbox"
                  class="form-check-input"
                  [(ngModel)]="form.toConfirm"
                />
                <label class="form-check-label" for="shipping-confirm">
                  {{ 'admin.shipping.toConfirm' | transloco }}
                </label>
              </div>
            </div>
          </div>
        </form>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="close()">
          {{ 'action.cancel' | transloco }}
        </button>
        <button
          modalFooter
          type="submit"
          form="shipping-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving()"
        >
          {{ 'action.save' | transloco }}
        </button>
      </soz-modal>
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
  protected readonly shown = signal<ShippingRow | null>(null);
  protected readonly editing = signal<string | null>(null);
  protected readonly open = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for every rate, 'confirm' for the ones still to be checked. */
  protected readonly filter = signal('');

  protected form: ShippingForm = this.empty();

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'truck',
        tone: 'primary',
      },
      {
        key: 'confirm',
        label: this.transloco.translate('admin.shipping.toConfirm'),
        count: rows.filter((row) => row.toConfirm).length,
        icon: 'alert-fill',
        tone: 'wait',
      },
      {
        key: 'fixed',
        label: this.transloco.translate('admin.shipping.confirmed'),
        count: rows.filter((row) => !row.toConfirm).length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
    ];
  });

  protected readonly shownRows = computed<readonly ShippingRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.zone.toLowerCase().includes(needle) ||
        row.countries.join(' ').toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'confirm' && row.toConfirm) ||
        (this.filter() === 'fixed' && !row.toConfirm);
      return matches && fits;
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.filter.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.shownRows());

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

  protected refresh(): void {
    this.result.reload();
  }

  protected apply(): void {
    this.search.set(this.searchDraft.trim());
    this.list.reset();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.search.set('');
    this.filter.set('');
    this.list.reset();
  }

  protected add(): void {
    this.editing.set(null);
    this.form = this.empty();
    this.problem.set(null);
    this.open.set(true);
  }

  protected edit(row: ShippingRow): void {
    this.shown.set(null);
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
    this.problem.set(null);
    this.open.set(true);
  }

  protected close(): void {
    this.open.set(false);
    this.editing.set(null);
    this.form = this.empty();
  }

  /** One country on or off; the list keeps the order of the country list itself. */
  protected toggleCountry(code: string): void {
    this.form.countries = this.form.countries.includes(code)
      ? this.form.countries.filter((chosen) => chosen !== code)
      : this.countries.filter((known) => known === code || this.form.countries.includes(known));
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const id = this.editing();
    const call =
      id === null ? this.api.createShipping(this.form) : this.api.updateShipping(id, this.form);
    call.subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
        this.close();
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
