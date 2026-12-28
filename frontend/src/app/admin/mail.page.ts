import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import { MailRow } from '../core/api/admin.models';
import {
  AdminBarComponent,
  AdminHeaderComponent,
  AdminSizeComponent,
  AdminTile,
  AdminTilesComponent,
  listPage,
} from './admin-ui';

/**
 * The mail queue: every message leaves through the outbox, which sends it after the transaction
 * with retries. What keeps failing is shown with its error, so a human can act on it (R8.1).
 */
@Component({
  selector: 'soz-admin-mail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslocoPipe,
    IconComponent,
    ModalComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NumberPipe,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    AdminSizeComponent,
    PagerComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.mail' | transloco" (refresh)="refresh()" />
    <p class="mt-3 measure opacity-80">{{ 'admin.mail.intro' | transloco }}</p>

    <soz-admin-tiles [tiles]="tiles()" [filters]="false" />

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
    } @else if (result.data(); as queue) {
      <soz-admin-bar [title]="'admin.mail.failed' | transloco">
        <soz-admin-size
          [fieldId]="'mail-size'"
          [value]="list.size()"
          (valueChange)="list.setSize($event)"
        />
      </soz-admin-bar>
      @if (queue.failed.length === 0) {
        <soz-empty-state
          class="mt-4 d-block"
          [title]="'admin.mail.empty.title' | transloco"
          [description]="'admin.mail.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.mail.failed' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.mail.to' | transloco }}</th>
                <th scope="col">{{ 'admin.mail.subject' | transloco }}</th>
                <th scope="col">{{ 'admin.mail.template' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.mail.attempts' | transloco }}</th>
                <th scope="col">{{ 'admin.mail.when' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (mail of list.items(); track mail.id) {
                <tr>
                  <td class="fs-sm" dir="ltr">{{ mail.toAddress }}</td>
                  <td>{{ mail.subject }}</td>
                  <td class="fs-sm" dir="ltr">{{ mail.template }}</td>
                  <td class="numeric text-end fw-semibold">{{ mail.attempts | num }}</td>
                  <td class="text-nowrap fs-sm">{{ moment(mail.createdAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.mail.details' | transloco"
                        [title]="'admin.mail.details' | transloco"
                        (click)="shown.set(mail)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [disabled]="busy()"
                        [attr.aria-label]="'admin.mail.retry' | transloco"
                        [title]="'admin.mail.retry' | transloco"
                        (click)="retry(mail.id)"
                      >
                        <soz-icon [name]="'return'" [size]="20" />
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

    @if (shown(); as mail) {
      <soz-modal
        [title]="'admin.mail.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div class="panel panel-round border border-line p-4 mb-3">
          <span class="eyebrow d-block mb-1">{{ 'admin.mail.subject' | transloco }}</span>
          <span class="d-block fs-xl fw-semibold">{{ mail.subject }}</span>
          <span class="d-block fs-sm opacity-70" dir="ltr">{{ mail.toAddress }}</span>
        </div>
        <dl class="mb-3 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.mail.template' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">{{ mail.template }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.mail.attempts' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">{{ mail.attempts | num }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.mail.when' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ moment(mail.createdAt) }}</dd>
          </div>
        </dl>
        @if (mail.lastError) {
          <div class="panel panel-round border border-line p-4">
            <p class="eyebrow mb-1">{{ 'admin.mail.error' | transloco }}</p>
            <p class="mb-0 measure fs-sm" dir="ltr">{{ mail.lastError }}</p>
          </div>
        }
        <button
          modalFooter
          type="button"
          class="btn btn-secondary btn-sm"
          [disabled]="busy()"
          (click)="retry(mail.id)"
        >{{ 'admin.mail.retry' | transloco }}</button>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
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
  protected readonly shown = signal<MailRow | null>(null);

  protected readonly result = load(() => this.api.mailQueue());

  /** The failed mail is read one page at a time. */
  protected readonly list = listPage(() => this.result.data()?.failed ?? []);

  /** How the queue stands. These tiles count; they do not filter, because the list is the
      failed mail alone. */
  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const queue = this.result.data();
    return [
      {
        key: 'waiting',
        label: this.transloco.translate('admin.mail.waiting'),
        count: queue?.waiting ?? 0,
        icon: 'clock',
        tone: 'wait',
      },
      {
        key: 'stuck',
        label: this.transloco.translate('admin.mail.stuck'),
        count: queue?.stuck ?? 0,
        icon: 'alert-fill',
        tone: 'bad',
      },
      {
        key: 'sent',
        label: this.transloco.translate('admin.mail.sent'),
        count: queue?.sent ?? 0,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
    ];
  });

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.mail'), path: '/admin/mail', noindex: true },
      this.language.code(),
    );
  }

  protected refresh(): void {
    this.result.reload();
  }

  protected retry(id: string): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.retryMail(id).subscribe({
      next: () => {
        this.busy.set(false);
        this.shown.set(null);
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
