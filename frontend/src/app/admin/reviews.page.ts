import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminReviewRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent, StatusTone } from '../ui/status-label';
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
  initialsOf,
  listPage,
} from './admin-ui';

/** A review is read before it reaches a book page (§10). */
@Component({
  selector: 'soz-admin-reviews-page',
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
    <soz-admin-header [title]="'admin.nav.reviews' | transloco" (refresh)="refresh()" />

    <soz-admin-tiles [tiles]="tiles()" [active]="status()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.review.table' | transloco">
      <soz-admin-size
        [fieldId]="'review-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'review-search'"
          [placeholder]="'admin.review.searchHint' | transloco"
          [(value)]="searchDraft"
        />
        <button type="submit" class="btn btn-primary btn-sm">
          {{ 'admin.filter.apply' | transloco }}
        </button>
        @if (search() !== '' || status() !== '') {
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
    } @else if (shownRows(); as reviews) {
      @if (reviews.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.review.empty.title' | transloco"
          [description]="'admin.review.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.reviews' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.book.title' | transloco }}</th>
                <th scope="col">{{ 'admin.review.reader' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.review.rating' | transloco }}</th>
                <th scope="col">{{ 'admin.review.status' | transloco }}</th>
                <th scope="col">{{ 'admin.order.date' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'books', row.bookSlug]"
                      class="link fw-semibold"
                    >{{ row.bookTitle }}</a>
                    @if (row.title) {
                      <span class="d-block text-truncate fs-sm opacity-70">{{ row.title }}</span>
                    }
                  </td>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(row) }}</span>
                      <span class="min-w-0 text-truncate">{{ row.reader }}</span>
                    </span>
                  </td>
                  <td class="numeric text-end fw-semibold">{{ row.rating }}/5</td>
                  <td>
                    <soz-status
                      [label]="'reviewStatus.' + row.status | transloco"
                      [tone]="tone(row.status)"
                    />
                  </td>
                  <td class="text-nowrap fs-sm">{{ moment(row.createdAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.review.details' | transloco"
                        [title]="'admin.review.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [disabled]="row.status !== 'PENDING'"
                        [attr.aria-label]="'admin.review.decide' | transloco"
                        [title]="'admin.review.decide' | transloco"
                        (click)="decideOn(row)"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="busy()"
                        [attr.aria-label]="'admin.review.delete' | transloco"
                        [title]="'admin.review.delete' | transloco"
                        (click)="asked.set(row)"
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

    @if (shown(); as row) {
      <soz-modal
        [title]="'admin.review.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.book.title' | transloco }}</span>
            <span class="d-block fs-xl fw-semibold">{{ row.bookTitle }}</span>
            <span class="d-block fs-sm opacity-70">{{ row.reader }}</span>
          </span>
          <soz-status
            [label]="'reviewStatus.' + row.status | transloco"
            [tone]="tone(row.status)"
          />
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.review.rating' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl fw-semibold">{{ row.rating }}/5</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.order.date' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ moment(row.createdAt) }}</dd>
          </div>
        </dl>
        @if (row.title || row.body) {
          <div class="panel panel-round border border-line p-4">
            @if (row.title) {
              <p class="mb-1 fw-semibold">{{ row.title }}</p>
            }
            @if (row.body) {
              <p class="mb-0 measure text-preline">{{ row.body }}</p>
            }
          </div>
        }
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    <!-- Publishing or refusing, on one sheet: the reason travels with the refusal. -->
    @if (deciding(); as row) {
      <soz-modal
        [title]="'admin.review.decide' | transloco"
        [closeLabel]="'action.close' | transloco"
        (closed)="deciding.set(null)"
      >
        <p class="mb-3 fw-semibold">{{ row.bookTitle }}</p>
        <label class="form-label fs-sm fw-medium" for="review-reason">
          {{ 'admin.review.reason' | transloco }}
        </label>
        <input id="review-reason" name="reason" class="form-control" [(ngModel)]="reason" />
        <button
          modalFooter
          type="button"
          class="btn btn-secondary btn-sm"
          [disabled]="busy()"
          (click)="decide(row, false)"
        >{{ 'admin.review.reject' | transloco }}</button>
        <button
          modalFooter
          type="button"
          class="btn btn-primary btn-sm"
          [disabled]="busy()"
          (click)="decide(row, true)"
        >{{ 'admin.review.approve' | transloco }}</button>
      </soz-modal>
    }

    @if (asked(); as row) {
      <soz-admin-confirm
        [title]="'admin.review.delete' | transloco"
        [text]="'admin.review.delete.text' | transloco: { reader: row.reader, title: row.bookTitle }"
        [confirmLabel]="'admin.review.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(row)"
      />
    }
  `,
})
export class AdminReviewsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly status = signal('PENDING');
  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly rows = signal<readonly AdminReviewRow[]>([]);
  protected readonly shown = signal<AdminReviewRow | null>(null);
  protected readonly deciding = signal<AdminReviewRow | null>(null);
  protected readonly asked = signal<AdminReviewRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected reason = '';

  /** Every review at once, so the tiles can count them and the filter stays in the browser. */
  protected readonly result = load(() => this.api.reviews(null));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'star',
        tone: 'primary',
      },
      {
        key: 'PENDING',
        label: this.transloco.translate('reviewStatus.PENDING'),
        count: rows.filter((row) => row.status === 'PENDING').length,
        icon: 'clock',
        tone: 'wait',
      },
      {
        key: 'APPROVED',
        label: this.transloco.translate('reviewStatus.APPROVED'),
        count: rows.filter((row) => row.status === 'APPROVED').length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
      {
        key: 'REJECTED',
        label: this.transloco.translate('reviewStatus.REJECTED'),
        count: rows.filter((row) => row.status === 'REJECTED').length,
        icon: 'x-circle-fill',
        tone: 'bad',
      },
    ];
  });

  protected readonly shownRows = computed<readonly AdminReviewRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.bookTitle.toLowerCase().includes(needle) ||
        row.reader.toLowerCase().includes(needle) ||
        (row.title ?? '').toLowerCase().includes(needle) ||
        (row.body ?? '').toLowerCase().includes(needle);
      return matches && (this.status() === '' || row.status === this.status());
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
      {
        title: this.transloco.translate('admin.nav.reviews'),
        path: '/admin/reviews',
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
    this.status.set('');
    this.list.reset();
  }

  protected tone(status: string): StatusTone {
    switch (status) {
      case 'APPROVED':
        return 'done';
      case 'REJECTED':
        return 'attention';
      default:
        return 'wait';
    }
  }

  protected initials(row: AdminReviewRow): string {
    return initialsOf(row.reader);
  }

  protected decideOn(row: AdminReviewRow): void {
    this.problem.set(null);
    this.reason = '';
    this.deciding.set(row);
  }

  protected decide(row: AdminReviewRow, approve: boolean): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const reason = this.reason.trim();
    this.api.decideReview(row.id, approve, reason === '' ? null : reason).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.deciding.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  protected remove(row: AdminReviewRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteReview(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.review.removed'), 'done');
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
