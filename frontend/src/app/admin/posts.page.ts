import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { PostRow } from '../core/api/admin.models';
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

const TYPES = ['NEWS', 'PRESENTATION', 'SIGNING', 'CULTURE', 'FAIR', 'INTERVIEW'];

/** News and events. Every text has a tab per language, and a missing one is named (§8). */
@Component({
  selector: 'soz-admin-posts-page',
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
    AdminConfirmComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.posts' | transloco" (refresh)="refresh()">
      <a
        [routerLink]="['/', language.code(), 'admin', 'posts', 'new']"
        class="btn btn-primary btn-sm"
      >
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.post.add' | transloco }}
      </a>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="status()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.post.table' | transloco">
      <soz-admin-size
        [fieldId]="'post-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'post-search'"
          [placeholder]="'admin.post.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <label class="visually-hidden" for="post-type">{{ 'admin.post.type' | transloco }}</label>
        <select
          id="post-type"
          name="type"
          class="form-select form-select-sm w-auto"
          [(ngModel)]="typeDraft"
        >
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of types; track value) {
            <option [value]="value">{{ 'news.type.' + value | transloco }}</option>
          }
        </select>
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || type() !== '' || status() !== '') {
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
    } @else if (shownRows(); as posts) {
      @if (posts.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.post.empty.title' | transloco"
          [description]="'admin.post.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.posts' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.post.title' | transloco }}</th>
                <th scope="col">{{ 'admin.post.type' | transloco }}</th>
                <th scope="col">{{ 'admin.post.status' | transloco }}</th>
                <th scope="col">{{ 'admin.post.when' | transloco }}</th>
                <th scope="col">{{ 'admin.text.missing' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (post of list.items(); track post.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'posts', post.id]"
                      class="link fw-semibold"
                    >{{ post.title }}</a>
                    <span class="d-block text-truncate fs-sm opacity-70" dir="ltr">{{ post.slug }}</span>
                  </td>
                  <td class="fs-sm">{{ 'news.type.' + post.type | transloco }}</td>
                  <td>
                    <soz-status
                      [label]="'contentStatus.' + post.status | transloco"
                      [tone]="post.status === 'PUBLISHED' ? 'done' : 'wait'"
                    />
                  </td>
                  <td class="text-nowrap fs-sm">{{ when(post) }}</td>
                  <td class="fs-sm" dir="ltr">
                    {{ post.missingLanguages.length === 0 ? '—' : post.missingLanguages.join(', ') }}
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.post.details' | transloco"
                        [title]="'admin.post.details' | transloco"
                        (click)="shown.set(post)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <a
                        class="btn-icon btn-icon-primary"
                        [routerLink]="['/', language.code(), 'admin', 'posts', post.id]"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </a>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="busy()"
                        [attr.aria-label]="'admin.post.delete' | transloco"
                        [title]="'admin.post.delete' | transloco"
                        (click)="asked.set(post)"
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

    @if (shown(); as post) {
      <soz-modal
        [title]="'admin.post.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.post.title' | transloco }}</span>
            <span class="d-block fs-2xl fw-semibold">{{ post.title }}</span>
            <span class="d-block fs-sm opacity-70" dir="ltr">{{ post.slug }}</span>
          </span>
          <soz-status
            [label]="'contentStatus.' + post.status | transloco"
            [tone]="post.status === 'PUBLISHED' ? 'done' : 'wait'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.post.type' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'news.type.' + post.type | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.post.when' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ when(post) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.text.missing' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">
              {{ post.missingLanguages.length === 0 ? '—' : post.missingLanguages.join(', ') }}
            </dd>
          </div>
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'posts', post.id]"
          (click)="shown.set(null)"
        >{{ 'admin.post.edit' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as post) {
      <soz-admin-confirm
        [title]="'admin.post.delete' | transloco"
        [text]="'admin.post.delete.text' | transloco: { title: post.title }"
        [confirmLabel]="'admin.post.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(post)"
      />
    }
  `,
})
export class AdminPostsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly types = TYPES;
  protected readonly status = signal('');
  protected typeDraft = '';
  protected readonly type = signal('');
  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly rows = signal<readonly PostRow[]>([]);
  protected readonly shown = signal<PostRow | null>(null);
  protected readonly asked = signal<PostRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** Every post at once, so the tiles can count them and the filter stays in the browser. */
  protected readonly result = load(() => this.api.posts(null, null));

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
    ];
  });

  protected readonly shownRows = computed<readonly PostRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.title.toLowerCase().includes(needle) ||
        row.slug.toLowerCase().includes(needle);
      return (
        matches &&
        (this.status() === '' || row.status === this.status()) &&
        (this.type() === '' || row.type === this.type())
      );
    });
  });

  /** A tile filters the list and brings it back to the first page. */
  protected pick(key: string): void {
    this.status.set(key);
    this.list.reset();
  }

  /** The table shows one page of the rows that got through the filters. */
  protected readonly list = listPage(() => this.shownRows());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.posts'), path: '/admin/posts', noindex: true },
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
    this.type.set(this.typeDraft);
    this.list.reset();
  }

  protected clear(): void {
    this.searchDraft = '';
    this.typeDraft = '';
    this.search.set('');
    this.type.set('');
    this.status.set('');
    this.list.reset();
  }

  protected when(post: PostRow): string {
    const value = post.eventAt ?? post.publishedAt;
    return value === null ? '—' : formatDate(value, this.language.locale());
  }

  protected remove(post: PostRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deletePost(post.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.post.removed'), 'done');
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
