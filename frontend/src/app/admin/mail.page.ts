import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/**
 * The outbox. Mail is never sent from a request: it is written here first and sent afterwards,
 * with retries. What keeps failing is shown with its error, so a human can act on it (R8.1).
 */
@Component({
  selector: 'soz-admin-mail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'admin.nav.mail' | transloco }}</h1>
    <p class="mt-2 measure opacity-80">{{ 'admin.mail.intro' | transloco }}</p>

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
    } @else if (result.data(); as queue) {
      <dl class="mt-8 grid gap-4 sm:grid-cols-3">
        <div class="border border-line px-4 py-3">
          <dt class="text-sm opacity-70">{{ 'admin.mail.waiting' | transloco }}</dt>
          <dd class="numeric text-2xl">{{ queue.waiting }}</dd>
        </div>
        <div class="border border-line px-4 py-3">
          <dt class="text-sm opacity-70">{{ 'admin.mail.stuck' | transloco }}</dt>
          <dd class="numeric text-2xl">{{ queue.stuck }}</dd>
        </div>
        <div class="border border-line px-4 py-3">
          <dt class="text-sm opacity-70">{{ 'admin.mail.sent' | transloco }}</dt>
          <dd class="numeric text-2xl">{{ queue.sent }}</dd>
        </div>
      </dl>

      <h2 class="mt-12 text-lg">{{ 'admin.mail.failed' | transloco }}</h2>
      @if (queue.failed.length === 0) {
        <soz-empty-state
          class="mt-4 block"
          [title]="'admin.mail.empty.title' | transloco"
          [description]="'admin.mail.empty.description' | transloco"
        />
      } @else {
        <table class="soz-table mt-4 w-full">
          <caption class="sr-only">{{ 'admin.mail.failed' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'admin.mail.to' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.mail.subject' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.mail.template' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.mail.attempts' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.mail.when' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.mail.error' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.mail.action' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (mail of queue.failed; track mail.id) {
              <tr>
                <td dir="ltr">{{ mail.toAddress }}</td>
                <td>{{ mail.subject }}</td>
                <td dir="ltr">{{ mail.template }}</td>
                <td class="numeric text-end">{{ mail.attempts }}</td>
                <td>{{ moment(mail.createdAt) }}</td>
                <td class="text-sm" dir="ltr">{{ mail.lastError ?? '–' }}</td>
                <td class="text-end">
                  <button
                    type="button"
                    class="min-h-[44px] border border-line px-3 py-2"
                    [disabled]="busy()"
                    (click)="retry(mail.id)"
                  >{{ 'admin.mail.retry' | transloco }}</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    }
  `,
})
export class AdminMailPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() => this.api.mailQueue());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.mail'), path: '/admin/mail', noindex: true },
      this.language.code(),
    );
  }

  protected retry(id: number): void {
    this.busy.set(true);
    this.problem.set(null);
    this.api.retryMail(id).subscribe({
      next: () => {
        this.busy.set(false);
        this.toasts.show(this.transloco.translate('admin.mail.retried'));
        this.result.reload();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.problem.set(ApiError.from(error).messageKey);
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
