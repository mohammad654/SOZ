import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { SubscriberRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';

/** Who asked for the newsletter and what they asked for. Unsubscribing marks, never deletes. */
@Component({
  selector: 'soz-admin-newsletter-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, LoadingComponent, EmptyStateComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'admin.nav.newsletter' | transloco }}</h1>

    <label class="mt-6 d-flex align-items-center gap-3">
      <input type="checkbox" [checked]="activeOnly()" (change)="toggleActive()" class="size-5" />
      <span class="fw-medium">{{ 'admin.subscriber.activeOnly' | transloco }}</span>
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
        [title]="'admin.subscriber.empty.title' | transloco"
        [description]="'admin.subscriber.empty.description' | transloco"
      />
    } @else {
      <table class="soz-table mt-8 w-100">
        <caption class="visually-hidden">{{ 'admin.nav.newsletter' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.subscriber.email' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.subscriber.interests' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.subscriber.confirmed' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.subscriber.since' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td dir="ltr">
                {{ row.email }}
                @if (row.name) {
                  <span class="d-block fs-sm opacity-70">{{ row.name }}</span>
                }
              </td>
              <td>
                @if (row.wantsBooks) {
                  <span class="d-block fs-sm">{{ 'admin.subscriber.books' | transloco }}</span>
                }
                @if (row.wantsEvents) {
                  <span class="d-block fs-sm">{{ 'admin.subscriber.events' | transloco }}</span>
                }
                @if (row.wantsOffers) {
                  <span class="d-block fs-sm">{{ 'admin.subscriber.offers' | transloco }}</span>
                }
              </td>
              <td>
                {{ (row.confirmed ? 'admin.yes' : 'admin.no') | transloco }}
                @if (row.unsubscribed) {
                  <span class="d-block fs-sm">{{ 'admin.subscriber.unsubscribed' | transloco }}</span>
                }
              </td>
              <td>{{ date(row.createdAt) }}</td>
              <td class="text-end">
                @if (!row.unsubscribed) {
                  <button
                    type="button"
                    class="link min-h-44"
                    [disabled]="busy()"
                    (click)="unsubscribe(row.id)"
                  >{{ 'admin.subscriber.unsubscribe' | transloco }}</button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminNewsletterPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly activeOnly = signal(true);
  protected readonly rows = signal<readonly SubscriberRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected readonly result = load(() => this.api.subscribers(this.activeOnly()));

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.newsletter'),
        path: '/admin/newsletter',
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

  protected toggleActive(): void {
    this.activeOnly.update((value) => !value);
    this.result.reload();
  }

  protected unsubscribe(id: number): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.unsubscribe(id).subscribe({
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

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
