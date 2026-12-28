import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { DiscountForm, DiscountRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDate } from '../core/i18n/format';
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
  AdminConfirmComponent,
  AdminHeaderComponent,
  AdminSearchComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  listPage,
} from './admin-ui';

/** Discount codes. A fixed-price book never joins a discount (D-09), which the server enforces. */
@Component({
  selector: 'soz-admin-discounts-page',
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
    AdminConfirmComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.discounts' | transloco" (refresh)="refresh()">
      <button type="button" class="btn btn-primary btn-sm" (click)="add()">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.discount.add' | transloco }}
      </button>
    </soz-admin-header>
    <p class="mt-3 measure opacity-80">{{ 'admin.discount.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.discount.table' | transloco">
      <soz-admin-size
        [fieldId]="'discount-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'discount-search'"
          [placeholder]="'admin.discount.searchHint' | transloco"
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
    } @else if (shownRows(); as discounts) {
      @if (discounts.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.discount.empty.title' | transloco"
          [description]="'admin.discount.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.discounts' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.discount.code' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.discount.percentage' | transloco }}</th>
                <th scope="col">{{ 'admin.discount.period' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.discount.used' | transloco }}</th>
                <th scope="col">{{ 'admin.discount.active' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td class="fw-semibold" dir="ltr">{{ row.code }}</td>
                  <td class="numeric text-end">{{ row.percentage }}%</td>
                  <td class="text-nowrap fs-sm">{{ date(row.startsOn) }} – {{ date(row.endsOn) }}</td>
                  <td class="numeric text-end">
                    {{ row.usedCount | num }}@if (row.maxUses !== null) {<span> / {{ row.maxUses | num }}</span>}
                  </td>
                  <td>
                    @if (editing() === row.id) {
                      <label class="visually-hidden" [for]="'row-active-' + row.id">
                        {{ 'admin.discount.active' | transloco }}
                      </label>
                      <select
                        [id]="'row-active-' + row.id"
                        class="form-select form-select-sm"
                        [ngModel]="draft() ? 'true' : 'false'"
                        [ngModelOptions]="{ standalone: true }"
                        (ngModelChange)="draft.set($event === 'true')"
                      >
                        <option value="true">{{ 'admin.yes' | transloco }}</option>
                        <option value="false">{{ 'admin.no' | transloco }}</option>
                      </select>
                    } @else {
                      <soz-status
                        [label]="(row.active ? 'admin.yes' : 'admin.no') | transloco"
                        [tone]="row.active ? 'done' : 'neutral'"
                      />
                    }
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      @if (editing() === row.id) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-ok"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.save' | transloco"
                          [title]="'action.save' | transloco"
                          (click)="saveActive(row)"
                        >
                          <soz-icon [name]="'check'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.cancel' | transloco"
                          [title]="'action.cancel' | transloco"
                          (click)="editing.set(null)"
                        >
                          <soz-icon [name]="'close'" [size]="20" />
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="btn-icon btn-icon-info"
                          [attr.aria-label]="'admin.discount.details' | transloco"
                          [title]="'admin.discount.details' | transloco"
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
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          [disabled]="row.usedCount > 0 || busy()"
                          [attr.aria-label]="'admin.discount.delete' | transloco"
                          [title]="'admin.discount.delete' | transloco"
                          (click)="asked.set(row)"
                        >
                          <soz-icon [name]="'delete'" [size]="20" />
                        </button>
                      }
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
        [title]="'admin.discount.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.discount.code' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold" dir="ltr">{{ row.code }}</span>
          </span>
          <soz-status
            [label]="(row.active ? 'admin.yes' : 'admin.no') | transloco"
            [tone]="row.active ? 'done' : 'neutral'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.discount.percentage' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl fw-semibold">{{ row.percentage }}%</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.discount.used' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">
              {{ row.usedCount | num }}@if (row.maxUses !== null) {<span> / {{ row.maxUses | num }}</span>}
            </dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.discount.period' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(row.startsOn) }} – {{ date(row.endsOn) }}</dd>
          </div>
        </dl>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="editFull(row)">
          {{ 'admin.discount.edit' | transloco }}
        </button>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- A code is made and changed on one sheet. -->
    @if (open()) {
      <soz-modal
        [title]="(editingFull() === null ? 'admin.discount.add' : 'admin.discount.edit') | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="close()"
      >
        <form id="discount-form" (ngSubmit)="save()">
          <div class="row g-3">
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="discount-code">
                {{ 'admin.discount.code' | transloco }}
              </label>
              <input
                id="discount-code"
                name="code"
                class="form-control"
                dir="ltr"
                [(ngModel)]="form.code"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="discount-percentage">
                {{ 'admin.discount.percentage' | transloco }}
              </label>
              <input
                id="discount-percentage"
                name="percentage"
                type="number"
                min="1"
                max="100"
                step="0.01"
                class="form-control"
                [(ngModel)]="form.percentage"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="discount-starts">
                {{ 'admin.discount.startsOn' | transloco }}
              </label>
              <input
                id="discount-starts"
                name="startsOn"
                type="date"
                class="form-control"
                [(ngModel)]="form.startsOn"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="discount-ends">
                {{ 'admin.discount.endsOn' | transloco }}
              </label>
              <input
                id="discount-ends"
                name="endsOn"
                type="date"
                class="form-control"
                [(ngModel)]="form.endsOn"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="discount-max">
                {{ 'admin.discount.maxUses' | transloco }}
              </label>
              <input
                id="discount-max"
                name="maxUses"
                type="number"
                min="1"
                class="form-control"
                [(ngModel)]="form.maxUses"
              />
            </div>
            <div class="col-12 col-md-6 d-flex align-items-end">
              <div class="form-check">
                <input
                  id="discount-active"
                  name="active"
                  type="checkbox"
                  class="form-check-input"
                  [(ngModel)]="form.active"
                />
                <label class="form-check-label" for="discount-active">
                  {{ 'admin.discount.active' | transloco }}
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
          form="discount-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving()"
        >
          {{ 'action.save' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as row) {
      <soz-admin-confirm
        [title]="'admin.discount.delete' | transloco"
        [text]="'admin.discount.delete.text' | transloco: { code: row.code }"
        [confirmLabel]="'admin.discount.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(row)"
      />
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
  protected readonly shown = signal<DiscountRow | null>(null);
  protected readonly asked = signal<DiscountRow | null>(null);
  /** The row open for the one small change, and the sheet open for the whole code. */
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal(true);
  protected readonly editingFull = signal<string | null>(null);
  protected readonly open = signal(false);
  protected readonly saving = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for every code, 'on' for the ones that run, 'off' for the ones switched off. */
  protected readonly filter = signal('');

  protected form: DiscountForm = this.empty();

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'hash',
        tone: 'primary',
      },
      {
        key: 'on',
        label: this.transloco.translate('admin.discount.activeTile'),
        count: rows.filter((row) => row.active).length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
      {
        key: 'off',
        label: this.transloco.translate('admin.discount.offTile'),
        count: rows.filter((row) => !row.active).length,
        icon: 'pause',
        tone: '',
      },
    ];
  });

  protected readonly shownRows = computed<readonly DiscountRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches = needle === '' || row.code.toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'on' && row.active) ||
        (this.filter() === 'off' && !row.active);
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
    this.editingFull.set(null);
    this.form = this.empty();
    this.problem.set(null);
    this.open.set(true);
  }

  /** The row opens where it stands: on or off, which is what staff change most. */
  protected edit(row: DiscountRow): void {
    this.problem.set(null);
    this.draft.set(row.active);
    this.editing.set(row.id);
  }

  protected editFull(row: DiscountRow): void {
    this.shown.set(null);
    this.editingFull.set(row.id);
    this.form = {
      code: row.code,
      percentage: row.percentage,
      startsOn: row.startsOn,
      endsOn: row.endsOn,
      maxUses: row.maxUses,
      active: row.active,
    };
    this.problem.set(null);
    this.open.set(true);
  }

  protected close(): void {
    this.open.set(false);
    this.editingFull.set(null);
    this.form = this.empty();
  }

  protected saveActive(row: DiscountRow): void {
    if (this.busy()) {
      return;
    }
    if (this.draft() === row.active) {
      this.editing.set(null);
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api
      .updateDiscount(row.id, {
        code: row.code,
        percentage: row.percentage,
        startsOn: row.startsOn,
        endsOn: row.endsOn,
        maxUses: row.maxUses,
        active: this.draft(),
      })
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.busy.set(false);
          this.editing.set(null);
          this.toasts.show(this.transloco.translate('admin.saved'));
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.busy.set(false);
          this.editing.set(null);
        },
      });
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const id = this.editingFull();
    const call =
      id === null ? this.api.createDiscount(this.form) : this.api.updateDiscount(id, this.form);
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

  /** A code goes only when it was never used; the API refuses one that was. */
  protected remove(row: DiscountRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteDiscount(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.discount.removed'), 'done');
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected date(value: string | null): string {
    return value === null ? '—' : formatDate(value, this.language.locale());
  }
}
