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
import { IconComponent } from '../../ui/icon';
import { ModalComponent } from '../../ui/modal';
import { PagerComponent } from '../../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../../ui/states';
import { ToastService } from '../../ui/toast.service';
import {
  AdminBarComponent,
  AdminConfirmComponent,
  AdminHeaderComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  initialsOf,
  listPage,
} from '../admin-ui';
import { isoDay } from './period';

/**
 * The agreements with the writers (R7.1). Terms are never edited: an agreement gets an end date and
 * a new one starts the next day, so what was counted before stays counted (§9.6).
 */
@Component({
  selector: 'soz-finance-agreements-page',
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
    AdminConfirmComponent,
  ],
  template: `
    <soz-admin-header [title]="'finance.nav.agreements' | transloco" (refresh)="result.reload()">
      <button type="button" class="btn btn-primary btn-sm" (click)="adding.set(true)">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'finance.agreement.add' | transloco }}
      </button>
    </soz-admin-header>
    <p class="mt-3 measure opacity-80">{{ 'finance.agreement.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [active]="only()" (picked)="setOnly($event)" />

    @if (problem()) {
      <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

    <soz-admin-bar [title]="'finance.nav.agreements' | transloco">
      <soz-admin-size
        [fieldId]="'agreement-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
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
    } @else if (shownRows().length === 0) {
      <soz-empty-state
        class="mt-4 d-block"
        [title]="'finance.empty.title' | transloco"
        [description]="'finance.empty.description' | transloco"
      />
    } @else {
      <div class="table-card mt-4">
        <table class="soz-table w-100">
          <caption class="visually-hidden">{{ 'finance.nav.agreements' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'admin.project.author' | transloco }}</th>
              <th scope="col">{{ 'admin.book.title' | transloco }}</th>
              <th scope="col">{{ 'finance.model' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'finance.advance' | transloco }}</th>
              <th scope="col">{{ 'finance.agreement.period' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of list.items(); track row.id) {
              <tr>
                <td>
                  <span class="d-flex align-items-center gap-2 min-w-0">
                    <span class="avatar" aria-hidden="true">{{ initials(row.authorName) }}</span>
                    <span class="min-w-0 text-truncate fw-medium">{{ row.authorName }}</span>
                  </span>
                </td>
                <td class="fs-sm">{{ row.bookTitle }}</td>
                <td>
                  <span class="d-block fs-sm">{{ 'royaltyModel.' + row.model | transloco }}</span>
                  @if (row.share !== null) {
                    <span class="d-block fs-sm opacity-70">{{ row.share }}%</span>
                  }
                  @if (row.amountPerCopy !== null) {
                    <span class="d-block fs-sm opacity-70">{{ money(row.amountPerCopy) }}</span>
                  }
                </td>
                <td class="numeric text-end">{{ money(row.advance) }}</td>
                <td>
                  @if (row.endsOn === null) {
                    <span class="pill pill-ok">{{ 'finance.agreement.open' | transloco }}</span>
                  } @else {
                    <span class="pill">{{ date(row.endsOn) }}</span>
                  }
                  <span class="d-block fs-sm opacity-70">{{ date(row.startsOn) }}</span>
                </td>
                <td>
                  <span class="d-flex align-items-center justify-content-end gap-1">
                    <button
                      type="button"
                      class="btn-icon btn-icon-info"
                      [attr.aria-label]="'finance.agreement.details' | transloco"
                      [title]="'finance.agreement.details' | transloco"
                      (click)="shown.set(row)"
                    >
                      <soz-icon [name]="'eye'" [size]="20" />
                    </button>
                    <button
                      type="button"
                      class="btn-icon btn-icon-danger"
                      [disabled]="row.endsOn !== null || saving()"
                      [attr.aria-label]="'finance.agreement.end' | transloco"
                      [title]="'finance.agreement.end' | transloco"
                      (click)="ending.set(row)"
                    >
                      <soz-icon [name]="'pause'" [size]="20" />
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

    @if (shown(); as row) {
      <soz-modal
        [title]="'finance.agreement.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div class="panel panel-round border border-line p-4 mb-3">
          <span class="eyebrow d-block mb-1">{{ 'admin.project.author' | transloco }}</span>
          <span class="d-block fs-xl fw-semibold">{{ row.authorName }}</span>
          <span class="d-block fs-sm opacity-70">{{ row.bookTitle }}</span>
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.model' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'royaltyModel.' + row.model | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.advance' | transloco }}</dt>
            <dd class="numeric mb-0 fs-xl">{{ money(row.advance) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.agreement.startsOn' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(row.startsOn) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'finance.agreement.period' | transloco }}</dt>
            <dd class="mb-0 fs-lg">
              {{ row.endsOn ? date(row.endsOn) : ('finance.agreement.open' | transloco) }}
            </dd>
          </div>
        </dl>
        @if (row.note) {
          <div class="panel panel-round border border-line p-4">
            <p class="eyebrow mb-1">{{ 'finance.note' | transloco }}</p>
            <p class="mb-0 measure text-preline">{{ row.note }}</p>
          </div>
        }
      </soz-modal>
    }

    @if (ending(); as row) {
      <soz-admin-confirm
        [title]="'finance.agreement.end' | transloco"
        [text]="row.authorName + ' — ' + row.bookTitle"
        [confirmLabel]="'finance.agreement.end' | transloco"
        [busy]="saving()"
        (confirmed)="end(row.id)"
        (closed)="ending.set(null)"
      />
    }

    @if (adding()) {
      <soz-modal
        [title]="'finance.agreement.add' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="adding.set(false)"
      >
        <form id="agreement-form" class="d-flex flex-column gap-4" (ngSubmit)="save()">
          <div class="d-grid gap-4 grid-md-2">
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.project.author' | transloco }}</span>
              <select name="authorId" class="form-select" [(ngModel)]="form.authorId">
                @for (author of authors.data() ?? []; track author.id) {
                  <option [ngValue]="author.id">{{ author.name }}</option>
                }
              </select>
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.book.title' | transloco }}</span>
              <select name="bookId" class="form-select" [(ngModel)]="form.bookId">
                @for (book of books(); track book.id) {
                  <option [ngValue]="book.id">{{ book.title }}</option>
                }
              </select>
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.model' | transloco }}</span>
              <select name="model" class="form-select" [(ngModel)]="form.model">
                @for (model of models; track model) {
                  <option [value]="model">{{ 'royaltyModel.' + model | transloco }}</option>
                }
              </select>
            </label>
            @if (form.model === 'FIXED_PER_COPY') {
              <label class="d-flex flex-column gap-1">
                <span class="form-label mb-0">{{ 'finance.agreement.amountPerCopy' | transloco }}</span>
                <input
                  name="amountPerCopy"
                  type="number"
                  min="0"
                  step="0.01"
                  class="form-control"
                  [(ngModel)]="form.amountPerCopy"
                />
              </label>
            } @else {
              <label class="d-flex flex-column gap-1">
                <span class="form-label mb-0">{{ 'finance.agreement.share' | transloco }}</span>
                <input
                  name="share"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  class="form-control"
                  [(ngModel)]="form.share"
                />
              </label>
            }
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.advance' | transloco }}</span>
              <input
                name="advance"
                type="number"
                min="0"
                step="0.01"
                class="form-control"
                [(ngModel)]="form.advance"
              />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'finance.agreement.startsOn' | transloco }}</span>
              <input name="startsOn" type="date" class="form-control" [(ngModel)]="form.startsOn" />
            </label>
          </div>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'finance.note' | transloco }}</span>
            <textarea name="note" rows="2" class="form-control" [(ngModel)]="form.note"></textarea>
          </label>
        </form>
        <button
          modalFooter
          type="submit"
          form="agreement-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving() || form.authorId === '' || form.bookId === ''"
        >{{ 'action.save' | transloco }}</button>
        <button modalFooter type="button" class="btn btn-quiet btn-sm" (click)="adding.set(false)">
          {{ 'action.cancel' | transloco }}
        </button>
      </soz-modal>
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
  protected readonly adding = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly shown = signal<AgreementRow | null>(null);
  protected readonly ending = signal<AgreementRow | null>(null);
  /** 'all', 'open' or 'ended' — which agreements the table shows. */
  protected readonly only = signal('all');

  protected readonly authors = load(() => this.admin.authors());
  private readonly bookList = load(() => this.admin.books(null, null, 0, null));
  protected readonly books = computed(() => this.bookList.data()?.items ?? []);
  protected readonly result = load(() => this.api.agreements(null, null));

  protected readonly shownRows = computed(() => {
    const only = this.only();
    return this.rows().filter(
      (row) =>
        only === 'all' ||
        (only === 'open' && row.endsOn === null) ||
        (only === 'ended' && row.endsOn !== null),
    );
  });

  /** How many agreements run, and how many have been closed. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: 'all',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'list',
        tone: 'primary',
      },
      {
        key: 'open',
        label: this.transloco.translate('finance.agreement.open'),
        count: rows.filter((row) => row.endsOn === null).length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
      {
        key: 'ended',
        label: this.transloco.translate('finance.agreement.ended'),
        count: rows.filter((row) => row.endsOn !== null).length,
        icon: 'pause',
        tone: '',
      },
    ];
  });

  /** The table shows one page of the rows of the period. */
  protected readonly list = listPage(() => this.shownRows());

  protected form: AgreementForm = {
    authorId: '',
    bookId: '',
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

  protected setOnly(key: string): void {
    this.only.set(key);
    this.list.reset();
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
        this.adding.set(false);
        this.result.reload();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected end(id: string): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    this.api.endAgreement(id, isoDay(new Date())).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.saving.set(false);
        this.ending.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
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
