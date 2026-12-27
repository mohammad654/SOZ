import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { WrittenPageRow } from '../core/api/admin.models';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import {
  AdminBarComponent,
  AdminHeaderComponent,
  AdminSearchComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  listPage,
} from './admin-ui';

/**
 * The written pages of the site. A legal page is never removed here: it is changed and kept, and
 * a draft is marked as one until someone qualified has read it (§6, guardrail 12).
 */
@Component({
  selector: 'soz-admin-pages-page',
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
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    AdminSizeComponent,
    PagerComponent,
    AdminSearchComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.pages' | transloco" (refresh)="refresh()">
      <a
        [routerLink]="['/', language.code(), 'admin', 'pages', 'new']"
        class="btn btn-primary btn-sm"
      >
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.page.add' | transloco }}
      </a>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.page.table' | transloco">
      <soz-admin-size
        [fieldId]="'page-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'page-search'"
          [placeholder]="'admin.page.searchHint' | transloco"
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

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (shownRows(); as pages) {
      @if (pages.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.page.empty.title' | transloco"
          [description]="'admin.page.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.pages' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.page.title' | transloco }}</th>
                <th scope="col">{{ 'admin.post.status' | transloco }}</th>
                <th scope="col">{{ 'admin.page.legal' | transloco }}</th>
                <th scope="col">{{ 'admin.text.missing' | transloco }}</th>
                <th scope="col">{{ 'admin.author.changed' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (page of list.items(); track page.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'pages', page.id]"
                      class="link fw-semibold"
                    >{{ page.title }}</a>
                    <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ page.slug }}</span>
                  </td>
                  <td>
                    <soz-status
                      [label]="'contentStatus.' + page.status | transloco"
                      [tone]="page.status === 'PUBLISHED' ? 'done' : 'wait'"
                    />
                  </td>
                  <td class="fs-sm">
                    {{ (page.legal ? 'admin.yes' : 'admin.no') | transloco }}
                    @if (page.concept) {
                      <span class="d-block opacity-70">{{ 'admin.page.concept' | transloco }}</span>
                    }
                  </td>
                  <td class="fs-sm" dir="ltr">
                    {{ page.missingLanguages.length === 0 ? '—' : page.missingLanguages.join(', ') }}
                  </td>
                  <td class="text-nowrap fs-sm">{{ date(page.updatedAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.page.details' | transloco"
                        [title]="'admin.page.details' | transloco"
                        (click)="shown.set(page)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <a
                        class="btn-icon btn-icon-primary"
                        [routerLink]="['/', language.code(), 'admin', 'pages', page.id]"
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
          [page]="list.page()"
          [totalPages]="list.totalPages()"
          [label]="'state.pager' | transloco"
          (goTo)="list.goTo($event)"
        />
      }
    }

    @if (shown(); as page) {
      <soz-modal
        [title]="'admin.page.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.page.title' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold">{{ page.title }}</span>
            <span class="d-block fs-sm opacity-70" dir="ltr">{{ page.slug }}</span>
          </span>
          <soz-status
            [label]="'contentStatus.' + page.status | transloco"
            [tone]="page.status === 'PUBLISHED' ? 'done' : 'wait'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.page.legal' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ (page.legal ? 'admin.yes' : 'admin.no') | transloco }}</dd>
            @if (page.concept) {
              <dd class="mb-0 fs-sm opacity-70">{{ 'admin.page.concept' | transloco }}</dd>
            }
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.author.changed' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(page.updatedAt) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.text.missing' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">
              {{ page.missingLanguages.length === 0 ? '—' : page.missingLanguages.join(', ') }}
            </dd>
          </div>
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'pages', page.id]"
          (click)="shown.set(null)"
        >{{ 'admin.page.edit' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }
  `,
})
export class AdminPagesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.pages());
  protected readonly rows = signal<readonly WrittenPageRow[]>([]);
  protected readonly shown = signal<WrittenPageRow | null>(null);

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for every page, then the published, the drafts and the legal ones. */
  protected readonly filter = signal('');

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'pages',
        tone: 'primary',
      },
      {
        key: 'PUBLISHED',
        label: this.transloco.translate('contentStatus.PUBLISHED'),
        count: rows.filter((row) => row.status === 'PUBLISHED').length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
      {
        key: 'DRAFT',
        label: this.transloco.translate('contentStatus.DRAFT'),
        count: rows.filter((row) => row.status === 'DRAFT').length,
        icon: 'edit',
        tone: 'wait',
      },
      {
        key: 'legal',
        label: this.transloco.translate('admin.page.legal'),
        count: rows.filter((row) => row.legal).length,
        icon: 'shield',
        tone: 'info',
      },
    ];
  });

  protected readonly shownRows = computed<readonly WrittenPageRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.title.toLowerCase().includes(needle) ||
        row.slug.toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'legal' ? row.legal : row.status === this.filter());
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
      { title: this.transloco.translate('admin.nav.pages'), path: '/admin/pages', noindex: true },
      this.language.code(),
    );
    effect(() => {
      const rows = this.result.data();
      if (rows) {
        this.rows.set(rows);
      }
    });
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

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
