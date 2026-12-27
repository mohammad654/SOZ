import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminBookRow } from '../core/api/admin.models';
import { formatDate, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** The tone a book's status reads in, beside the word itself (§7). */
function bookStatusTone(status: string): StatusTone {
  switch (status) {
    case 'PUBLISHED':
      return 'done';
    case 'COMING_SOON':
      return 'progress';
    case 'DRAFT':
      return 'wait';
    default:
      return 'neutral';
  }
}

/** Every book, with its status, price and stock. One click opens the editor (R10.2). */
@Component({
  selector: 'soz-admin-books-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    IconComponent,
    ModalComponent,
    PagerComponent,
    StatusLabelComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NumberPipe,
  ],
  template: `
    <header class="d-flex flex-wrap align-items-end justify-content-between gap-4">
      <h1>{{ 'admin.nav.books' | transloco }}</h1>
      <span class="d-flex flex-wrap align-items-center gap-2">
        <button type="button" class="btn btn-secondary btn-sm" (click)="refresh()">
          <soz-icon [name]="'return'" [size]="16" />
          {{ 'action.refresh' | transloco }}
        </button>
        <a
          [routerLink]="['/', language.code(), 'admin', 'books', 'new']"
          class="btn btn-primary btn-sm"
        >
          <soz-icon [name]="'plus'" [size]="16" />
          {{ 'admin.book.add' | transloco }}
        </a>
      </span>
    </header>

    <div class="mt-8 d-flex flex-wrap align-items-center justify-content-between gap-3">
      <h2 class="fs-base">{{ 'admin.book.table' | transloco }}</h2>
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <label class="d-flex align-items-center gap-2 fs-sm" for="book-size">
          {{ 'state.perPage' | transloco }}
        </label>
        <select
          id="book-size"
          name="size"
          class="form-select form-select-sm w-auto"
          [ngModel]="size()"
          (ngModelChange)="resize(+$event)"
        >
          @for (option of sizes; track option) {
            <option [value]="option">{{ option | num }}</option>
          }
        </select>
        <div class="position-relative grow flex-sm-grow-0">
          <label class="visually-hidden" for="book-search">{{ 'admin.filter.search' | transloco }}</label>
          <soz-icon
            [name]="'search'"
            [size]="16"
            class="pe-none position-absolute start-3 top-50 translate-middle-y opacity-60"
          />
          <input
            id="book-search"
            name="search"
            [(ngModel)]="searchDraft"
            class="form-control ps-9 w-sm-80"
            [placeholder]="'admin.book.searchHint' | transloco"
          />
        </div>
        <label class="visually-hidden" for="book-status">{{ 'admin.filter.status' | transloco }}</label>
        <select
          id="book-status"
          name="status"
          class="form-select form-select-sm w-auto"
          [(ngModel)]="statusDraft"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (option of statuses; track option) {
            <option [value]="option">{{ 'bookStatus.' + option | transloco }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (query().search !== '' || query().status !== '') {
          <button type="button" class="btn btn-quiet btn-sm" (click)="clear()">
            {{ 'admin.filter.clear' | transloco }}
          </button>
        }
      </form>
    </div>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as paged) {
      @if (paged.items.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.book.empty.title' | transloco"
          [description]="'admin.book.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.books' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.book.title' | transloco }}</th>
                <th scope="col">{{ 'admin.book.authors' | transloco }}</th>
                <th scope="col">{{ 'admin.filter.status' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.book.price' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.book.stock' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (book of paged.items; track book.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'books', book.id]"
                      class="link fw-semibold"
                    >{{ book.title }}</a>
                    <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ book.slug }}</span>
                  </td>
                  <td>{{ book.authors }}</td>
                  <td>
                    <soz-status
                      [label]="'bookStatus.' + book.status | transloco"
                      [tone]="tone(book.status)"
                    />
                  </td>
                  <td class="numeric text-end fw-semibold">
                    {{ money(book.salePrice ?? book.price) }}
                    @if (book.salePrice) {
                      <span class="d-block fw-normal fs-sm opacity-70">{{ money(book.price) }}</span>
                    }
                  </td>
                  <td class="numeric text-end" [class.fw-semibold]="book.stock < 5">
                    {{ book.stock | num }}
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.book.details' | transloco"
                        [title]="'admin.book.details' | transloco"
                        (click)="shown.set(book)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <a
                        class="btn-icon btn-icon-primary"
                        [routerLink]="['/', language.code(), 'admin', 'books', book.id]"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </a>
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <soz-pager
          class="mt-8 d-block"
          [page]="paged.page"
          [totalPages]="paged.totalPages"
          [label]="'state.pager' | transloco"
          (goTo)="goTo($event)"
        />
      }
    }

    <!-- The book on one sheet, without leaving the list. -->
    @if (shown(); as book) {
      <soz-modal
        [title]="'admin.book.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.book.title' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold">{{ book.title }}</span>
            <span class="d-block fs-sm opacity-70" dir="ltr">{{ book.slug }}</span>
          </span>
          <soz-status
            [label]="'bookStatus.' + book.status | transloco"
            [tone]="tone(book.status)"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.authors' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ book.authors }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.language' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'language.' + book.language | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.price' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl fw-semibold">{{ money(book.salePrice ?? book.price) }}</dd>
            @if (book.salePrice) {
              <dd class="numeric mb-0 fs-sm opacity-70">{{ money(book.price) }}</dd>
            }
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.stock' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">{{ book.stock | num }}</dd>
          </div>
          @if (book.publishedOn) {
            <div class="panel panel-round border border-line p-4">
              <dt class="eyebrow mb-1">{{ 'admin.book.publishedOn' | transloco }}</dt>
              <dd class="mb-0 fs-lg">{{ date(book.publishedOn) }}</dd>
            </div>
          }
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.updated' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(book.updatedAt) }}</dd>
          </div>
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'books', book.id]"
          (click)="shown.set(null)"
        >{{ 'admin.book.edit' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class AdminBooksPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly statuses = ['DRAFT', 'PUBLISHED', 'COMING_SOON'];

  protected searchDraft = '';
  protected statusDraft = '';
  /** The book the detail sheet shows. */
  protected readonly shown = signal<AdminBookRow | null>(null);

  /** How many books stand on one page; the shortest is the first. */
  protected readonly sizes = [10, 15, 20];
  protected readonly size = signal(10);

  private readonly page = signal(0);
  protected readonly query = signal({ search: '', status: '' });

  protected readonly result = load(() =>
    this.api.books(
      this.query().status === '' ? null : this.query().status,
      this.query().search === '' ? null : this.query().search,
      this.page(),
      null,
      this.size(),
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.books'),
        path: '/admin/books',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected apply(): void {
    this.page.set(0);
    this.query.set({ search: this.searchDraft.trim(), status: this.statusDraft });
    this.result.reload();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.statusDraft = '';
    this.page.set(0);
    this.query.set({ search: '', status: '' });
    this.result.reload();
  }

  protected refresh(): void {
    this.result.reload();
  }

  protected resize(size: number): void {
    this.size.set(size);
    this.page.set(0);
    this.result.reload();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected tone(status: string): StatusTone {
    return bookStatusTone(status);
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
