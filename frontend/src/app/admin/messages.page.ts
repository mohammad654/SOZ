import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { MessageRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** What came in through the contact form, and whether someone has already answered it. */
@Component({
  selector: 'soz-admin-messages-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LoadingComponent, EmptyStateComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'admin.nav.messages' | transloco }}</h1>

    <label class="mt-6 flex items-center gap-3">
      <input type="checkbox" [checked]="openOnly()" (change)="toggleOpen()" class="size-5" />
      <span class="font-medium">{{ 'admin.message.openOnly' | transloco }}</span>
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
        [title]="'admin.message.empty.title' | transloco"
        [description]="'admin.message.empty.description' | transloco"
      />
    } @else {
      <ul class="mt-8 flex flex-col gap-6">
        @for (row of rows(); track row.id) {
          <li class="border border-line p-5">
            <p class="font-medium">{{ row.subject ?? ('admin.message.noSubject' | transloco) }}</p>
            <p class="mt-1 text-sm">
              {{ row.name }} · <span dir="ltr">{{ row.email }}</span>
              @if (row.phone) {
                <span dir="ltr"> · {{ row.phone }}</span>
              }
            </p>
            <p class="text-sm opacity-70">
              {{ moment(row.createdAt) }} · {{ 'messageKind.' + row.kind | transloco }} ·
              {{ 'language.' + row.locale | transloco }}
            </p>
            <p class="mt-3 max-w-prose whitespace-pre-line">{{ row.message }}</p>
            @if (row.handledAt) {
              <p class="mt-4 text-sm">
                {{ 'admin.message.handledAt' | transloco }}: {{ moment(row.handledAt) }}
                @if (row.handledBy) {
                  <span dir="ltr"> · {{ row.handledBy }}</span>
                }
              </p>
            } @else {
              <button
                type="button"
                class="mt-4 min-h-[44px] bg-cloth px-5 py-2 text-paper"
                [disabled]="busy()"
                (click)="handle(row.id)"
              >{{ 'admin.message.handle' | transloco }}</button>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class AdminMessagesPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly openOnly = signal(true);
  protected readonly rows = signal<readonly MessageRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() => this.api.messages(this.openOnly()));

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.messages'),
        path: '/admin/messages',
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
    this.api.handleMessage(id).subscribe({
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
