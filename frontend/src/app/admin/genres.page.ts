import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { GenreRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import { TextTabsComponent } from './text-tabs';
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

/** The genres a book can sit in. Small enough to make and change in one sheet. */
@Component({
  selector: 'soz-admin-genres-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    TextTabsComponent,
    IconComponent,
    ModalComponent,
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
    <soz-admin-header [title]="'admin.nav.genres' | transloco" (refresh)="refresh()">
      <button type="button" class="btn btn-primary btn-sm" (click)="add()">
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.genre.add' | transloco }}
      </button>
    </soz-admin-header>

    <!-- How many genres carry a book and how many stand empty. A tile is also the filter on it. -->
    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.genre.table' | transloco">
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-size
          [fieldId]="'genre-size'"
          [value]="list.size()"
          (valueChange)="list.setSize($event)"
        />
        <soz-admin-search
          [fieldId]="'genre-search'"
          [placeholder]="'admin.genre.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <label class="visually-hidden" for="genre-slug-filter">
          {{ 'admin.book.slug' | transloco }}
        </label>
        <select
          id="genre-slug-filter"
          name="slug"
          class="form-select form-select-sm w-auto"
          [ngModel]="slugDraft"
          (ngModelChange)="pickSlug($event)"
        >
          <option value="">
            {{ 'admin.book.slug' | transloco }}: {{ 'admin.filter.all' | transloco }}
          </option>
          @for (genre of genres(); track genre.id) {
            <option [value]="genre.slug">{{ genre.slug }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || filter() !== '' || slugDraft !== '') {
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
    } @else if (rows(); as genres) {
      @if (genres.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.genre.empty.title' | transloco"
          [description]="'admin.genre.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.genres' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.genre.name' | transloco }}</th>
                <th scope="col">{{ 'admin.book.slug' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.genre.sortOrder' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.author.books' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (genre of list.items(); track genre.id) {
                <tr>
                  <td class="fw-semibold">{{ nameOf(genre) }}</td>
                  <td class="fs-sm opacity-70" dir="ltr">{{ genre.slug }}</td>
                  <td class="numeric text-end">{{ genre.sortOrder | num }}</td>
                  <td class="numeric text-end">{{ genre.books | num }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                        (click)="edit(genre)"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="!canDelete(genre) || busy()"
                        [attr.aria-label]="'admin.genre.delete' | transloco"
                        [title]="'admin.genre.delete' | transloco"
                        (click)="asked.set(genre)"
                      >
                        <soz-icon [name]="'delete'" [size]="20" />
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

    <!-- Making and changing a genre happen on the same sheet, because it is three fields. -->
    @if (open()) {
      <soz-modal
        [title]="(editing() === null ? 'admin.genre.add' : 'admin.genre.edit') | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="close()"
      >
        <form id="genre-form" (ngSubmit)="save()">
          <div class="row g-3">
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="genre-slug">
                {{ 'admin.book.slug' | transloco }}
              </label>
              <input
                id="genre-slug"
                name="slug"
                class="form-control"
                dir="ltr"
                [(ngModel)]="slug"
              />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label fs-sm fw-medium" for="genre-order">
                {{ 'admin.genre.sortOrder' | transloco }}
              </label>
              <input
                id="genre-order"
                name="sortOrder"
                type="number"
                min="0"
                class="form-control"
                [(ngModel)]="sortOrder"
              />
            </div>
          </div>
          <div class="mt-3">
            <soz-text-tabs [label]="'admin.genre.name' | transloco" name="name" [(values)]="name" />
          </div>
        </form>
        <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="close()">
          {{ 'action.cancel' | transloco }}
        </button>
        <button
          modalFooter
          type="submit"
          form="genre-form"
          class="btn btn-primary btn-sm"
          [disabled]="saving()"
        >
          {{ 'action.save' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as genre) {
      <soz-admin-confirm
        [title]="'admin.genre.delete' | transloco"
        [text]="'admin.genre.delete.text' | transloco: { name: nameOf(genre) }"
        [confirmLabel]="'admin.genre.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(genre)"
      />
    }
  `,
})
export class AdminGenresPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly session = inject(SessionService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly result = load(() => this.api.genres());
  protected readonly genres = signal<readonly GenreRow[]>([]);
  protected readonly editing = signal<number | null>(null);
  protected readonly open = signal(false);
  protected readonly asked = signal<GenreRow | null>(null);
  protected readonly saving = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly name = signal<Record<string, string>>({});
  protected slug = '';
  protected sortOrder = 0;

  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly filter = signal('');
  /** The web address the list is narrowed to. */
  protected slugDraft = '';
  private readonly address = signal('');

  /** All genres, then the ones a book sits in and the ones still empty. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.genres();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'list',
        tone: 'primary',
      },
      {
        key: 'used',
        label: this.transloco.translate('admin.genre.inUse'),
        count: rows.filter((row) => row.books > 0).length,
        icon: 'book',
        tone: 'ok',
      },
      {
        key: 'free',
        label: this.transloco.translate('admin.genre.unused'),
        count: rows.filter((row) => row.books === 0).length,
        icon: 'minus',
        tone: 'wait',
      },
    ];
  });

  protected readonly rows = computed<readonly GenreRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.genres().filter((genre) => {
      const matches =
        needle === '' ||
        genre.slug.toLowerCase().includes(needle) ||
        this.nameOf(genre).toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'used' && genre.books > 0) ||
        (this.filter() === 'free' && genre.books === 0);
      const addressed = this.address() === '' || genre.slug === this.address();
      return matches && fits && addressed;
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.filter.set(key);
    this.list.reset();
  }

  /** The web address works the moment it is chosen, as a tile does. */
  protected pickSlug(slug: string): void {
    this.slugDraft = slug;
    this.address.set(slug);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.rows());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.genres'), path: '/admin/genres', noindex: true },
      this.language.code(),
    );
    effect(() => {
      const rows = this.result.data();
      if (rows) {
        this.genres.set(rows);
      }
    });
  }

  protected nameOf(genre: GenreRow): string {
    return genre.name.values[this.language.code()] || genre.slug;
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
    this.slugDraft = '';
    this.address.set('');
    this.list.reset();
  }

  protected add(): void {
    this.reset();
    this.open.set(true);
  }

  protected edit(genre: GenreRow): void {
    this.problem.set(null);
    this.editing.set(genre.id);
    this.slug = genre.slug;
    this.sortOrder = genre.sortOrder;
    this.name.set({ ...genre.name.values });
    this.open.set(true);
  }

  protected close(): void {
    this.open.set(false);
    this.reset();
  }

  private reset(): void {
    this.editing.set(null);
    this.slug = '';
    this.sortOrder = 0;
    this.name.set({});
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const form = { slug: this.slug, name: this.name(), sortOrder: this.sortOrder };
    const id = this.editing();
    const call = id === null ? this.api.createGenre(form) : this.api.updateGenre(id, form);
    call.subscribe({
      next: (rows) => {
        this.genres.set(rows);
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

  /** A genre goes only when no book stands in it; the API checks that again. */
  protected canDelete(genre: GenreRow): boolean {
    return this.session.isOwner() && genre.books === 0;
  }

  protected remove(genre: GenreRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteGenre(genre.id).subscribe({
      next: (rows) => {
        this.genres.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.genre.removed'), 'done');
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }
}
