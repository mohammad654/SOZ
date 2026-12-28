import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { StockMovementRow, StockRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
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
import { bookStatusTone } from './books.page';

/** The same threshold the dashboard uses to call a book low in stock. */
const LOW_STOCK = 5;

/** Stock per book, and the movement that is the only way a number here changes (§13). */
@Component({
  selector: 'soz-admin-stock-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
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
    <soz-admin-header [title]="'admin.nav.stock' | transloco" (refresh)="refresh()" />
    <p class="mt-3 measure opacity-80">{{ 'admin.stock.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.stock.table' | transloco">
      <soz-admin-size
        [fieldId]="'stock-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'stock-search'"
          [placeholder]="'admin.stock.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <label class="visually-hidden" for="stock-status">
          {{ 'admin.filter.status' | transloco }}
        </label>
        <select
          id="stock-status"
          name="status"
          class="form-select form-select-sm w-auto"
          [ngModel]="statusDraft"
          (ngModelChange)="pickStatus($event)"
        >
          <option value="">
            {{ 'admin.filter.status' | transloco }}: {{ 'admin.filter.all' | transloco }}
          </option>
          @for (option of statuses; track option) {
            <option [value]="option">{{ 'bookStatus.' + option | transloco }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || filter() !== '' || statusDraft !== '') {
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
      @if (rows().length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.stock.empty.title' | transloco"
          [description]="'admin.stock.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.stock' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.book.title' | transloco }}</th>
                <th scope="col">{{ 'admin.book.status' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.book.stock' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.bookId) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'books', row.bookId]"
                      class="link fw-semibold"
                    >{{ row.title }}</a>
                    <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ row.slug }}</span>
                  </td>
                  <td>
                    <soz-status
                      [label]="'bookStatus.' + row.status | transloco"
                      [tone]="tone(row.status)"
                    />
                  </td>
                  <td class="numeric text-end" [class.fw-semibold]="row.stock < lowStock">
                    {{ row.stock | num }}
                    @if (row.stock < lowStock) {
                      <span class="ms-2 fs-sm fw-normal opacity-70">{{ 'admin.stock.low' | transloco }}</span>
                    }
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

      <!-- Stock changes only through a movement with a reason, never by typing a new number. -->
      <form class="panel panel-round border border-line mt-8 p-4" (ngSubmit)="move()">
        <h2 class="fs-base mb-3">{{ 'admin.stock.move' | transloco }}</h2>
        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label class="form-label fs-sm fw-medium" for="stock-book">
              {{ 'admin.book.title' | transloco }}
            </label>
            <select id="stock-book" name="bookId" class="form-select" [(ngModel)]="bookId">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (row of stock.data() ?? []; track row.bookId) {
                <option [ngValue]="row.bookId">{{ row.title }}</option>
              }
            </select>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label fs-sm fw-medium" for="stock-quantity">
              {{ 'admin.stock.quantity' | transloco }}
            </label>
            <input
              id="stock-quantity"
              name="quantity"
              type="number"
              class="form-control"
              [(ngModel)]="quantity"
            />
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label fs-sm fw-medium" for="stock-reason">
              {{ 'admin.stock.reason' | transloco }}
            </label>
            <select id="stock-reason" name="reason" class="form-select" [(ngModel)]="reason">
              @for (value of reasons; track value) {
                <option [value]="value">{{ 'stockReason.' + value | transloco }}</option>
              }
            </select>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label fs-sm fw-medium" for="stock-note">
              {{ 'admin.stock.note' | transloco }}
            </label>
            <input id="stock-note" name="note" class="form-control" [(ngModel)]="note" />
          </div>
        </div>
        <button
          type="submit"
          class="btn btn-primary mt-4"
          [disabled]="saving() || bookId === null || quantity === 0"
        >{{ 'admin.stock.save' | transloco }}</button>
      </form>

      <soz-admin-bar [title]="'admin.stock.history' | transloco">
        <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="applyMoves()">
          <soz-admin-size
            [fieldId]="'movement-size'"
            [value]="moves.size()"
            (valueChange)="moves.setSize($event)"
          />
          <soz-admin-search
            [fieldId]="'movement-search'"
            [placeholder]="'admin.stock.searchHint' | transloco"
            [(value)]="moveSearchDraft"
          />
          <label class="visually-hidden" for="movement-reason">
            {{ 'admin.stock.reason' | transloco }}
          </label>
          <select
            id="movement-reason"
            name="reason"
            class="form-select form-select-sm w-auto"
            [ngModel]="reasonDraft"
            (ngModelChange)="pickReason($event)"
          >
            <option value="">
              {{ 'admin.stock.reason' | transloco }}: {{ 'admin.filter.all' | transloco }}
            </option>
            @for (option of reasonsUsed(); track option) {
              <option [value]="option">{{ 'stockReason.' + option | transloco }}</option>
            }
          </select>
          <button type="submit" class="btn btn-primary btn-sm">
            {{ 'admin.filter.apply' | transloco }}
          </button>
          @if (moveSearch() !== '' || reasonDraft !== '') {
            <button type="button" class="btn btn-quiet btn-sm" (click)="clearMoves()">
              {{ 'admin.filter.clear' | transloco }}
            </button>
          }
        </form>
      </soz-admin-bar>
      @if (shownMovements().length === 0) {
        <soz-empty-state
          class="mt-4 d-block"
          [title]="'admin.stock.history.empty.title' | transloco"
          [description]="'admin.stock.history.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.stock.history' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.stock.when' | transloco }}</th>
                <th scope="col">{{ 'admin.book.title' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.stock.quantity' | transloco }}</th>
                <th scope="col">{{ 'admin.stock.reason' | transloco }}</th>
                <th scope="col">{{ 'admin.stock.by' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of moves.items(); track row.id) {
                <tr>
                  <td class="text-nowrap">{{ moment(row.createdAt) }}</td>
                  <td>{{ row.title }}</td>
                  <td class="numeric text-end fw-semibold">
                    {{ row.quantity > 0 ? '+' + row.quantity : row.quantity }}
                  </td>
                  <td>
                    {{ 'stockReason.' + row.reason | transloco }}
                    @if (row.note) {
                      <span class="d-block fs-sm opacity-70">{{ row.note }}</span>
                    }
                  </td>
                  <td dir="ltr">{{ row.by ?? '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <soz-pager
          class="mt-8 d-block"
          [page]="moves.page()"
          [totalPages]="moves.totalPages()"
          [label]="'state.pager' | transloco"
          (goTo)="moves.goTo($event)"
        />
      }
    }
  `,
})
export class AdminStockPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly lowStock = LOW_STOCK;
  protected readonly reasons = ['PRINT_RUN', 'RETURN', 'CORRECTION', 'DAMAGE', 'GIFT', 'INITIAL'];
  protected readonly stock = load(() => this.api.stock());
  private readonly history = load(() => this.api.movements());
  private readonly fresh = signal<readonly StockMovementRow[] | null>(null);
  protected readonly movements = computed(() => this.fresh() ?? this.history.data() ?? []);

  /** A tile filters the books and brings the table back to the first page. */
  protected pick(key: string): void {
    this.filter.set(key);
    this.list.reset();
  }

  /** The books table and the history each show one page at a time. */
  protected readonly list = listPage(() => this.rows());
  protected readonly moves = listPage(() => this.shownMovements());

  protected searchDraft = '';
  protected readonly search = signal('');
  /** The status the stock table is narrowed to, and the statuses a book may stand in. */
  protected statusDraft = '';
  private readonly status = signal('');
  protected readonly statuses = ['DRAFT', 'PUBLISHED', 'COMING_SOON'];
  /** The book and the reason the movements are narrowed to. */
  protected moveSearchDraft = '';
  protected readonly moveSearch = signal('');
  protected reasonDraft = '';
  private readonly chosenReason = signal('');
  /** '' for every book, 'low' for the ones running out, 'out' for the ones that are gone. */
  protected readonly filter = signal('');

  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected bookId: string | null = null;
  protected quantity = 0;
  protected reason = 'PRINT_RUN';
  protected note = '';

  /** How the shelves stand, counted from the list itself: all, running out, and empty. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.stock.data() ?? [];
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'package',
        tone: 'primary',
      },
      {
        key: 'low',
        label: this.transloco.translate('admin.stock.lowTile'),
        count: rows.filter((row) => row.stock > 0 && row.stock < LOW_STOCK).length,
        icon: 'alert-fill',
        tone: 'wait',
      },
      {
        key: 'out',
        label: this.transloco.translate('admin.stock.outTile'),
        count: rows.filter((row) => row.stock === 0).length,
        icon: 'x-circle-fill',
        tone: 'bad',
      },
    ];
  });

  protected readonly rows = computed<readonly StockRow[]>(() => {
    const needle = this.search().toLowerCase();
    return (this.stock.data() ?? []).filter((row) => {
      const matches =
        needle === '' ||
        row.title.toLowerCase().includes(needle) ||
        row.slug.toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'low' && row.stock > 0 && row.stock < LOW_STOCK) ||
        (this.filter() === 'out' && row.stock === 0);
      const stands = this.status() === '' || row.status === this.status();
      return matches && fits && stands;
    });
  });

  /** The reasons that actually stand in the history, so the list offers nothing empty. */
  protected readonly reasonsUsed = computed<readonly string[]>(() =>
    [...new Set(this.movements().map((row) => row.reason))].sort(),
  );

  /** The movements that got through the search and the reason. */
  protected readonly shownMovements = computed<readonly StockMovementRow[]>(() => {
    const needle = this.moveSearch().toLowerCase();
    return this.movements().filter((row) => {
      const matches = needle === '' || row.title.toLowerCase().includes(needle);
      const fits = this.chosenReason() === '' || row.reason === this.chosenReason();
      return matches && fits;
    });
  });

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.stock'), path: '/admin/stock', noindex: true },
      this.language.code(),
    );
  }

  protected refresh(): void {
    this.fresh.set(null);
    this.stock.reload();
    this.history.reload();
  }

  protected apply(): void {
    this.search.set(this.searchDraft.trim());
    this.list.reset();
  }

  /** The status works the moment it is chosen, as a tile does. */
  protected pickStatus(status: string): void {
    this.statusDraft = status;
    this.status.set(status);
    this.list.reset();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.search.set('');
    this.filter.set('');
    this.statusDraft = '';
    this.status.set('');
    this.list.reset();
  }

  protected applyMoves(): void {
    this.moveSearch.set(this.moveSearchDraft.trim());
    this.moves.reset();
  }

  protected pickReason(reason: string): void {
    this.reasonDraft = reason;
    this.chosenReason.set(reason);
    this.moves.reset();
  }

  protected clearMoves(): void {
    this.moveSearchDraft = '';
    this.moveSearch.set('');
    this.reasonDraft = '';
    this.chosenReason.set('');
    this.moves.reset();
  }

  protected tone(status: string) {
    return bookStatusTone(status);
  }

  protected move(): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.saving()) {
      return;
    }
    const bookId = this.bookId;
    if (bookId === null || this.quantity === 0) {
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
