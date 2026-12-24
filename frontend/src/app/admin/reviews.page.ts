import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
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
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** Reader reviews waiting to be checked. A rejected review keeps its reason (§11, R10.2). */
@Component({
  selector: 'soz-admin-reviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'admin.nav.reviews' | transloco }}</h1>

    <label class="mt-6 flex max-w-xs flex-col gap-1.5">
      <span class="text-sm font-medium">{{ 'admin.review.status' | transloco }}</span>
      <select
        name="status"
        [ngModel]="status()"
        (ngModelChange)="setStatus($event)"
        class="min-h-[44px] border border-line px-3 py-2"
      >
        <option value="">{{ 'admin.filter.all' | transloco }}</option>
        @for (value of statuses; track value) {
          <option [value]="value">{{ 'reviewStatus.' + value | transloco }}</option>
        }
      </select>
    </label>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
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
    } @else if (rows().length === 0) {
      <soz-empty-state
        class="mt-8 block"
        [title]="'admin.review.empty.title' | transloco"
        [description]="'admin.review.empty.description' | transloco"
      />
    } @else {
      <ul class="mt-8 flex flex-col gap-6">
        @for (row of rows(); track row.id) {
          <li class="border border-line p-5">
            <p class="font-medium">
              <a
                [routerLink]="['/', language.code(), 'books', row.bookSlug]"
                class="underline"
              >{{ row.bookTitle }}</a>
            </p>
            <p class="mt-1 text-sm opacity-70">
              {{ row.reader }} · {{ moment(row.createdAt) }} ·
              {{ 'reviewStatus.' + row.status | transloco }}
            </p>
            <p class="mt-2">{{ 'admin.review.rating' | transloco }}: {{ row.rating }}/5</p>
            @if (row.title) {
              <p class="mt-3 font-medium">{{ row.title }}</p>
            }
            @if (row.body) {
              <p class="mt-1 max-w-prose whitespace-pre-line">{{ row.body }}</p>
            }

            @if (row.status === 'PENDING') {
              <form class="mt-4 flex flex-wrap items-end gap-3" (ngSubmit)="decide(row.id, false)">
                <label class="flex flex-col gap-1.5">
                  <span class="text-sm font-medium">{{ 'admin.review.reason' | transloco }}</span>
                  <input
                    [name]="'reason' + row.id"
                    [(ngModel)]="reasons[row.id]"
                    class="min-h-[44px] border border-line px-3 py-2"
                  />
                </label>
                <button
                  type="button"
                  class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
                  [disabled]="busy()"
                  (click)="decide(row.id, true)"
                >{{ 'admin.review.approve' | transloco }}</button>
                <button type="submit" class="min-h-[44px] border border-ink px-5 py-2" [disabled]="busy()">
                  {{ 'admin.review.reject' | transloco }}
                </button>
              </form>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class AdminReviewsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly statuses = ['PENDING', 'APPROVED', 'REJECTED'];
  protected readonly status = signal('PENDING');
  protected readonly rows = signal<readonly AdminReviewRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly reasons: Record<number, string> = {};

  protected readonly result = load(() =>
    this.api.reviews(this.status() === '' ? null : this.status()),
  );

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

  protected setStatus(value: string): void {
    this.status.set(value);
    this.result.reload();
  }

  protected decide(id: number, approve: boolean): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const reason = (this.reasons[id] ?? '').trim();
    this.api.decideReview(id, approve, reason === '' ? null : reason).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
