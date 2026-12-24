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
    <p class="mt-3 max-w-prose opacity-80">{{ 'admin.withdrawal.intro' | transloco }}</p>

    <label class="mt-6 flex items-center gap-3">
      <input type="checkbox" [checked]="openOnly()" (change)="toggleOpen()" class="size-5" />
      <span class="font-medium">{{ 'admin.withdrawal.openOnly' | transloco }}</span>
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
        [title]="'admin.withdrawal.empty.title' | transloco"
        [description]="'admin.withdrawal.empty.description' | transloco"
      />
    } @else {
      <ul class="mt-8 flex flex-col gap-6">
        @for (row of rows(); track row.id) {
          <li class="border border-line p-5">
            <p class="font-medium">
              <a
                [routerLink]="['/', language.code(), 'admin', 'orders', row.orderId]"
                class="underline"
                dir="ltr"
              >{{ row.orderNumber }}</a>
            </p>
            <p class="text-sm opacity-70" dir="ltr">{{ row.email }}</p>
            <p class="mt-2 text-sm">
              {{ 'admin.withdrawal.confirmedAt' | transloco }}: {{ moment(row.confirmedAt) }}
            </p>
            @if (row.reason) {
              <p class="mt-2 max-w-prose">{{ row.reason }}</p>
            }
            @if (row.handledAt) {
              <p class="mt-3 text-sm">
                {{ 'admin.withdrawal.handledAt' | transloco }}: {{ moment(row.handledAt) }}
                @if (row.note) {
                  <span class="block opacity-80">{{ row.note }}</span>
                }
              </p>
            } @else {
              <form class="mt-4 flex flex-wrap items-end gap-3" (ngSubmit)="handle(row.id)">
                <label class="flex flex-col gap-1.5">
                  <span class="text-sm font-medium">{{ 'admin.order.note' | transloco }}</span>
                  <input
                    [name]="'note' + row.id"
                    [(ngModel)]="notes[row.id]"
                    class="min-h-[44px] border border-line px-3 py-2"
                  />
                </label>
                <button
                  type="submit"
                  class="min-h-[44px] bg-cloth px-5 py-2 text-paper"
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
