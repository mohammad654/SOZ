import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { WithdrawalRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** Withdrawals a reader asked for (D-10). Handling one is a note, never a deletion. */
@Component({
  selector: 'soz-admin-withdrawals-page',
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
    <h1>{{ 'admin.nav.withdrawals' | transloco }}</h1>
    <p class="mt-3 mw-prose opacity-80">{{ 'admin.withdrawal.intro' | transloco }}</p>

    <label class="mt-6 d-flex align-items-center gap-3">
      <input type="checkbox" [checked]="openOnly()" (change)="toggleOpen()" class="size-5" />
      <span class="fw-medium">{{ 'admin.withdrawal.openOnly' | transloco }}</span>
    </label>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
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
        class="mt-8 d-block"
        [title]="'admin.withdrawal.empty.title' | transloco"
        [description]="'admin.withdrawal.empty.description' | transloco"
      />
    } @else {
      <ul class="mt-8 d-flex flex-column gap-6">
        @for (row of rows(); track row.id) {
          <li class="border border-line p-5">
            <p class="fw-medium">
              <a
                [routerLink]="['/', language.code(), 'admin', 'orders', row.orderId]"
                class="link"
                dir="ltr"
              >{{ row.orderNumber }}</a>
            </p>
            <p class="fs-sm opacity-70" dir="ltr">{{ row.email }}</p>
            <p class="mt-2 fs-sm">
              {{ 'admin.withdrawal.confirmedAt' | transloco }}: {{ moment(row.confirmedAt) }}
            </p>
            @if (row.reason) {
              <p class="mt-2 mw-prose">{{ row.reason }}</p>
            }
            @if (row.handledAt) {
              <p class="mt-3 fs-sm">
                {{ 'admin.withdrawal.handledAt' | transloco }}: {{ moment(row.handledAt) }}
                @if (row.note) {
                  <span class="d-block opacity-80">{{ row.note }}</span>
                }
              </p>
            } @else {
              <form class="mt-4 d-flex flex-wrap align-items-end gap-3" (ngSubmit)="handle(row.id)">
                <label class="d-flex flex-column gap-1.5">
                  <span class="fs-sm fw-medium">{{ 'admin.order.note' | transloco }}</span>
                  <input
                    [name]="'note' + row.id"
                    [(ngModel)]="notes[row.id]"
                    class="min-h-44 border border-line px-3 py-2"
                  />
                </label>
                <button
                  type="submit"
                  class="min-h-44 bg-cloth px-5 py-2 text-gold"
                  [disabled]="busy()"
                >{{ 'admin.withdrawal.handle' | transloco }}</button>
              </form>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class AdminWithdrawalsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly openOnly = signal(true);
  protected readonly rows = signal<readonly WithdrawalRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly notes: Record<number, string> = {};

  protected readonly result = load(() => this.api.withdrawals(this.openOnly()));

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.withdrawals'),
        path: '/admin/withdrawals',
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

  protected toggleOpen(): void {
    this.openOnly.update((value) => !value);
    this.result.reload();
  }

  protected handle(id: number): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    const note = (this.notes[id] ?? '').trim();
    this.api.handleWithdrawal(id, note === '' ? null : note).subscribe({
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
