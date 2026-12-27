import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { ApiError } from '../core/api/api-error';
import { AdminBookRow, GenreRow } from '../core/api/admin.models';
import { formatDate, formatMoney } from '../core/i18n/format';
import { LANGUAGE_CODES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone } from '../ui/status-label';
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
} from './admin-ui';

/** The sign on each tile of the book board, beside its count. */
const TILE_ICONS: Readonly<Record<string, IconName>> = {
  '': 'list',
  DRAFT: 'edit',
  PUBLISHED: 'check-circle-fill',
  COMING_SOON: 'clock',
};

/** The tone a book's status reads in, beside the word itself (§7). */
export function bookStatusTone(status: string): StatusTone {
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
    AdminHeaderComponent,
    AdminBarComponent,
    AdminSizeComponent,
    AdminSearchComponent,
    AdminConfirmComponent,
    AdminTilesComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.books' | transloco" (refresh)="refresh()">
      <a
        [routerLink]="['/', language.code(), 'admin', 'books', 'new']"
        class="btn btn-primary btn-sm"
      >
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.book.add' | transloco }}
      </a>
    </soz-admin-header>

    <!-- How many books stand in each status. A tile is also the filter on it. -->
    <soz-admin-tiles [tiles]="tiles()" [active]="query().status" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.book.table' | transloco">
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-size [fieldId]="'book-size'" [value]="size()" (valueChange)="resize($event)" />
        <soz-admin-search
          [fieldId]="'book-search'"
          [placeholder]="'admin.book.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <label class="visually-hidden" for="book-language">
          {{ 'admin.book.language' | transloco }}
        </label>
        <select
          id="book-language"
          name="bookLang"
          class="form-select form-select-sm w-auto"
          [ngModel]="languageDraft"
          (ngModelChange)="pickLanguage($event)"
        >
          <option value="">{{ 'admin.book.language' | transloco }}: {{ 'admin.filter.all' | transloco }}</option>
          @for (code of languageCodes; track code) {
            <option [value]="code">{{ 'language.' + code | transloco }}</option>
          }
        </select>
        <label class="visually-hidden" for="book-genre">{{ 'admin.book.genres' | transloco }}</label>
        <select
          id="book-genre"
          name="genre"
          class="form-select form-select-sm w-auto"
          [ngModel]="genreDraft"
          (ngModelChange)="pickGenre($event)"
        >
          <option value="">{{ 'admin.book.genres' | transloco }}: {{ 'admin.filter.all' | transloco }}</option>
          @for (genre of genres(); track genre.id) {
            <option [value]="genre.id">{{ nameOf(genre) }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (
          query().search !== '' ||
          query().status !== '' ||
          query().language !== '' ||
          query().genre !== null
        ) {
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
                <th scope="col">{{ 'admin.book.language' | transloco }}</th>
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
                  <td>{{ 'language.' + book.language | transloco }}</td>
                  <td>
                    @if (editing() === book.id) {
                      <label class="visually-hidden" [for]="'row-status-' + book.id">
                        {{ 'admin.book.status' | transloco }}
                      </label>
                      <select
                        [id]="'row-status-' + book.id"
                        class="form-select form-select-sm"
                        [ngModel]="draft()"
                        [ngModelOptions]="{ standalone: true }"
                        (ngModelChange)="draft.set($event)"
                      >
                        @for (option of statuses; track option) {
                          <option [value]="option">{{ 'bookStatus.' + option | transloco }}</option>
                        }
                      </select>
                    } @else {
                      <soz-status
                        [label]="'bookStatus.' + book.status | transloco"
                        [tone]="tone(book.status)"
                      />
                    }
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
                      @if (editing() === book.id) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-ok"
                          [disabled]="busy()"
                          [attr.aria-label]="'action.save' | transloco"
                          [title]="'action.save' | transloco"
                          (click)="save(book)"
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
                          [attr.aria-label]="'admin.book.details' | transloco"
                          [title]="'admin.book.details' | transloco"
                          (click)="shown.set(book)"
                        >
                          <soz-icon [name]="'eye'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon btn-icon-primary"
                          [attr.aria-label]="'action.edit' | transloco"
                          [title]="'action.edit' | transloco"
                          (click)="edit(book)"
                        >
                          <soz-icon [name]="'edit'" [size]="20" />
                        </button>
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          [disabled]="!canDelete() || busy()"
                          [attr.aria-label]="'admin.book.delete' | transloco"
                          [title]="'admin.book.delete' | transloco"
                          (click)="asked.set(book)"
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

    @if (asked(); as book) {
      <soz-admin-confirm
        [title]="'admin.book.delete' | transloco"
        [text]="'admin.book.delete.text' | transloco: { title: book.title }"
        [confirmLabel]="'admin.book.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(book)"
      />
    }
  `,
})
export class AdminBooksPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly session = inject(SessionService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly statuses = ['DRAFT', 'PUBLISHED', 'COMING_SOON'];

  protected searchDraft = '';
  protected languageDraft = '';
  protected genreDraft = '';

  /** The languages a book may be written in, and the genres it may sit in. */
  protected readonly languageCodes = LANGUAGE_CODES;
  /** The book the detail sheet shows, the one whose removal is asked for, and the row open. */
  protected readonly shown = signal<AdminBookRow | null>(null);
  protected readonly asked = signal<AdminBookRow | null>(null);
  protected readonly editing = signal<number | null>(null);
  protected readonly draft = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** How many books stand on one page; the shortest is the first. */
  protected readonly size = signal(10);

  private readonly page = signal(0);
  protected readonly query = signal<{
    search: string;
    status: string;
    language: string;
    genre: number | null;
  }>({ search: '', status: '', language: '', genre: null });

  protected readonly result = load(() =>
    this.api.books(
      this.query().status === '' ? null : this.query().status,
      this.query().search === '' ? null : this.query().search,
      this.page(),
      null,
      this.size(),
      { bookLang: this.query().language === '' ? null : this.query().language, genre: this.query().genre },
    ),
  );

  private readonly genreList = load(() => this.api.genres());

  protected readonly genres = computed<readonly GenreRow[]>(() => this.genreList.data() ?? []);

  private readonly counts = load(() => this.api.bookCounts());

  /**
   * All, then every status a book stands in, in the order a book walks through them. All
   * carries the sum, so the first tile says how many there are in total. A status without
   * books is left out, except the one being filtered on, so the tile you just clicked does
   * not disappear from under the pointer.
   */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const counts = this.counts.data() ?? [];
    const all = counts.reduce((sum, row) => sum + row.count, 0);
    const rows: { status: string; count: number | null }[] = [{ status: '', count: all }];
    for (const status of this.statuses) {
      const count = counts.find((row) => row.status === status)?.count ?? null;
      if (count !== null || this.query().status === status) {
        rows.push({ status, count });
      }
    }
    return rows.map((row) => ({
      key: row.status,
      label:
        row.status === ''
          ? this.transloco.translate('admin.filter.all')
          : this.transloco.translate('bookStatus.' + row.status),
      count: row.count,
      icon: TILE_ICONS[row.status] ?? 'book',
      tone: this.tileTone(row.status),
    }));
  });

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

  /** A tile is the filter on its status; the search beside it stays as it stands. */
  protected pick(status: string): void {
    this.page.set(0);
    this.query.set({ ...this.query(), status });
    this.result.reload();
  }

  /** The language and the genre work the moment they are chosen, as a tile does. */
  protected pickLanguage(code: string): void {
    this.languageDraft = code;
    this.page.set(0);
    this.query.set({ ...this.query(), language: code });
    this.result.reload();
  }

  protected pickGenre(id: string): void {
    this.genreDraft = id;
    this.page.set(0);
    this.query.set({ ...this.query(), genre: id === '' ? null : Number(id) });
    this.result.reload();
  }

  protected apply(): void {
    this.page.set(0);
    this.query.set({ ...this.query(), search: this.searchDraft.trim() });
    this.result.reload();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.languageDraft = '';
    this.genreDraft = '';
    this.page.set(0);
    this.query.set({ search: '', status: '', language: '', genre: null });
    this.result.reload();
  }

  /** A genre reads in the language of the screen, and falls back on its web address. */
  protected nameOf(genre: GenreRow): string {
    return genre.name.values[this.language.code()] || genre.slug;
  }

  protected refresh(): void {
    this.result.reload();
    this.counts.reload();
  }

  /** All books read as the house colour; every status reads as the state it stands in. */
  private tileTone(status: string): string {
    if (status === '') {
      return 'primary';
    }
    switch (bookStatusTone(status)) {
      case 'done':
        return 'ok';
      case 'progress':
        return 'info';
      case 'wait':
        return 'wait';
      case 'attention':
        return 'bad';
      default:
        return '';
    }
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

  /** The row opens where it stands: the status becomes a field, the rest keeps its own screen. */
  protected edit(book: AdminBookRow): void {
    this.problem.set(null);
    this.draft.set(book.status);
    this.editing.set(book.id);
  }

  protected save(book: AdminBookRow): void {
    if (this.busy()) {
      return;
    }
    if (this.draft() === book.status) {
      this.editing.set(null);
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.changeBookStatus(book.id, this.draft()).subscribe({
      next: () => {
        this.busy.set(false);
        this.editing.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
        this.refresh();
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.editing.set(null);
      },
    });
  }

  /** Removing a book for good is the owner's alone; the API refuses one that is still used. */
  protected canDelete(): boolean {
    return this.session.isOwner();
  }

  protected remove(book: AdminBookRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteBook(book.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.book.removed'), 'done');
        this.refresh();
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }
}
