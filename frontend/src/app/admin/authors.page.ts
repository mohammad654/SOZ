import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminAuthorRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDate } from '../core/i18n/format';
import { LANGUAGE_CODES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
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
  initialsOf,
  listPage,
} from './admin-ui';

/** The writers and translators, and which account belongs to which name (§11). */
@Component({
  selector: 'soz-admin-authors-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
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
    <soz-admin-header [title]="'admin.nav.authors' | transloco" (refresh)="refresh()">
      <a
        [routerLink]="['/', language.code(), 'admin', 'authors', 'new']"
        class="btn btn-primary btn-sm"
      >
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.author.add' | transloco }}
      </a>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.author.table' | transloco">
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-size
          [fieldId]="'author-size'"
          [value]="list.size()"
          (valueChange)="list.setSize($event)"
        />
        <soz-admin-search
          [fieldId]="'author-search'"
          [placeholder]="'admin.author.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <label class="visually-hidden" for="author-language">
          {{ 'admin.author.languages' | transloco }}
        </label>
        <select
          id="author-language"
          name="authorLang"
          class="form-select form-select-sm w-auto"
          [ngModel]="languageDraft"
          (ngModelChange)="pickLanguage($event)"
        >
          <option value="">
            {{ 'admin.author.languages' | transloco }}: {{ 'admin.filter.all' | transloco }}
          </option>
          @for (code of languageCodes; track code) {
            <option [value]="code">{{ 'language.' + code | transloco }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || filter() !== '' || languageDraft !== '') {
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
    } @else if (rows(); as authors) {
      @if (authors.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.author.empty.title' | transloco"
          [description]="'admin.author.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.authors' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.author.name' | transloco }}</th>
                <th scope="col">{{ 'admin.author.account' | transloco }}</th>
                <th scope="col">{{ 'admin.author.languages' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.author.books' | transloco }}</th>
                <th scope="col">{{ 'admin.author.onSite' | transloco }}</th>
                <th scope="col">{{ 'admin.author.changed' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (author of list.items(); track author.id) {
                <tr>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(author) }}</span>
                      <span class="min-w-0">
                        <a
                          [routerLink]="['/', language.code(), 'admin', 'authors', author.id]"
                          class="link fw-semibold d-block text-truncate"
                        >{{ author.name }}</a>
                        <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ author.slug }}</span>
                      </span>
                    </span>
                  </td>
                  <td class="fs-sm" dir="ltr">{{ author.email ?? '—' }}</td>
                  <td class="fs-sm">{{ languagesOf(author) }}</td>
                  <td class="numeric text-end">{{ author.books | num }}</td>
                  <td>
                    <soz-status
                      [label]="(author.published ? 'admin.yes' : 'admin.no') | transloco"
                      [tone]="author.published ? 'done' : 'neutral'"
                    />
                  </td>
                  <td class="text-nowrap">{{ date(author.updatedAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.author.details' | transloco"
                        [title]="'admin.author.details' | transloco"
                        (click)="shown.set(author)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <a
                        class="btn-icon btn-icon-primary"
                        [routerLink]="['/', language.code(), 'admin', 'authors', author.id]"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </a>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="!canDelete(author) || busy()"
                        [attr.aria-label]="'admin.author.delete' | transloco"
                        [title]="'admin.author.delete' | transloco"
                        (click)="asked.set(author)"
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

    @if (shown(); as author) {
      <soz-modal
        [title]="'admin.author.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-flex align-items-center gap-3 min-w-0">
            <span class="avatar" aria-hidden="true">{{ initials(author) }}</span>
            <span class="d-block min-w-0">
              <span class="eyebrow d-block mb-1">{{ 'admin.author.name' | transloco }}</span>
              <span class="d-block fs-2xl fw-semibold">{{ author.name }}</span>
              <span class="d-block fs-sm opacity-70" dir="ltr">{{ author.slug }}</span>
            </span>
          </span>
          <soz-status
            [label]="(author.published ? 'admin.yes' : 'admin.no') | transloco"
            [tone]="author.published ? 'done' : 'neutral'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.author.account' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">{{ author.email ?? '—' }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.author.books' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">{{ author.books | num }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.author.changed' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(author.updatedAt) }}</dd>
          </div>
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'authors', author.id]"
          (click)="shown.set(null)"
        >{{ 'admin.author.edit' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as author) {
      <soz-admin-confirm
        [title]="'admin.author.delete' | transloco"
        [text]="'admin.author.delete.text' | transloco: { name: author.name }"
        [confirmLabel]="'admin.author.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(author)"
      />
    }
  `,
})
export class AdminAuthorsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly session = inject(SessionService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly result = load(() => this.api.authors());

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for everyone, 'on' for the names the site shows, 'off' for the ones it does not. */
  protected readonly filter = signal('');
  /** The language the list is narrowed to, and the languages a author may write in. */
  protected languageDraft = '';
  protected readonly languageCodes = LANGUAGE_CODES;
  private readonly writtenIn = signal('');
  protected readonly shown = signal<AdminAuthorRow | null>(null);
  protected readonly asked = signal<AdminAuthorRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.result.data() ?? [];
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'users',
        tone: 'primary',
      },
      {
        key: 'on',
        label: this.transloco.translate('admin.author.onSite'),
        count: rows.filter((row) => row.published).length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
      {
        key: 'off',
        label: this.transloco.translate('admin.author.offSite'),
        count: rows.filter((row) => !row.published).length,
        icon: 'eye-off',
        tone: 'wait',
      },
    ];
  });

  protected readonly rows = computed<readonly AdminAuthorRow[]>(() => {
    const needle = this.search().toLowerCase();
    return (this.result.data() ?? []).filter((row) => {
      const matches =
        needle === '' ||
        row.name.toLowerCase().includes(needle) ||
        row.slug.toLowerCase().includes(needle) ||
        (row.email ?? '').toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'on' && row.published) ||
        (this.filter() === 'off' && !row.published);
      const writes = this.writtenIn() === '' || row.languages.includes(this.writtenIn());
      return matches && fits && writes;
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.filter.set(key);
    this.list.reset();
  }

  /** The language works the moment it is chosen, as a tile does. */
  protected pickLanguage(code: string): void {
    this.languageDraft = code;
    this.writtenIn.set(code);
    this.list.reset();
  }

  /** The languages an author writes in, in the words of the screen. */
  protected languagesOf(author: AdminAuthorRow): string {
    if (author.languages.length === 0) {
      return '—';
    }
    return author.languages
      .map((code) => this.transloco.translate('language.' + code))
      .join(', ');
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.rows());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.authors'),
        path: '/admin/authors',
        noindex: true,
      },
      this.language.code(),
    );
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
    this.languageDraft = '';
    this.writtenIn.set('');
    this.list.reset();
  }

  protected initials(author: AdminAuthorRow): string {
    return initialsOf(author.name, author.email);
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }

  /**
   * An author goes only without books, and only at the owner's hand. The API checks the
   * projects, agreements, payouts, documents and invoices again before anything is removed.
   */
  protected canDelete(author: AdminAuthorRow): boolean {
    return this.session.isOwner() && author.books === 0;
  }

  protected remove(author: AdminAuthorRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteAuthor(author.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.author.removed'), 'done');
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
