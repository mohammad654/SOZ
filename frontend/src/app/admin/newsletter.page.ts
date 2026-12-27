import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { SubscriberRow } from '../core/api/admin.models';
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
  initialsOf,
  listPage,
} from './admin-ui';

/**
 * The newsletter list. Nobody is removed here: unsubscribing keeps the address on the list as
 * unsubscribed, so a mail is never sent to it again (§6).
 */
@Component({
  selector: 'soz-admin-newsletter-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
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
    <soz-admin-header [title]="'admin.nav.newsletter' | transloco" (refresh)="refresh()" />

    <soz-admin-tiles [tiles]="tiles()" [active]="filter()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.subscriber.table' | transloco">
      <soz-admin-size
        [fieldId]="'subscriber-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'subscriber-search'"
          [placeholder]="'admin.subscriber.searchHint' | transloco"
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
    } @else if (shownRows(); as subscribers) {
      @if (subscribers.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.subscriber.empty.title' | transloco"
          [description]="'admin.subscriber.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.newsletter' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.subscriber.email' | transloco }}</th>
                <th scope="col">{{ 'admin.subscriber.interests' | transloco }}</th>
                <th scope="col">{{ 'admin.subscriber.confirmed' | transloco }}</th>
                <th scope="col">{{ 'admin.subscriber.since' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of list.items(); track row.id) {
                <tr>
                  <td>
                    <span class="d-flex align-items-center gap-3">
                      <span class="avatar" aria-hidden="true">{{ initials(row) }}</span>
                      <span class="min-w-0">
                        <span class="d-block text-truncate" dir="ltr">{{ row.email }}</span>
                        @if (row.name) {
                          <span class="d-block text-truncate fs-sm opacity-70">{{ row.name }}</span>
                        }
                      </span>
                    </span>
                  </td>
                  <td class="fs-sm">{{ interests(row) }}</td>
                  <td>
                    <soz-status
                      [label]="label(row) | transloco"
                      [tone]="row.unsubscribed ? 'attention' : row.confirmed ? 'done' : 'wait'"
                    />
                  </td>
                  <td class="text-nowrap fs-sm">{{ date(row.createdAt) }}</td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.subscriber.details' | transloco"
                        [title]="'admin.subscriber.details' | transloco"
                        (click)="shown.set(row)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <button
                        type="button"
                        class="btn-icon btn-icon-primary"
                        [disabled]="row.unsubscribed || busy()"
                        [attr.aria-label]="'admin.subscriber.unsubscribe' | transloco"
                        [title]="'admin.subscriber.unsubscribe' | transloco"
                        (click)="asked.set(row)"
                      >
                        <soz-icon [name]="'sign-out'" [size]="20" />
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
        [title]="'admin.subscriber.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-flex align-items-center gap-3 min-w-0">
            <span class="avatar" aria-hidden="true">{{ initials(row) }}</span>
            <span class="d-block min-w-0">
              <span class="eyebrow d-block mb-1">{{ 'admin.subscriber.email' | transloco }}</span>
              <span class="d-block fs-xl fw-semibold" dir="ltr">{{ row.email }}</span>
              @if (row.name) {
                <span class="d-block fs-sm opacity-70">{{ row.name }}</span>
              }
            </span>
          </span>
          <soz-status
            [label]="label(row) | transloco"
            [tone]="row.unsubscribed ? 'attention' : row.confirmed ? 'done' : 'wait'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.subscriber.interests' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ interests(row) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.subscriber.since' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ date(row.createdAt) }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.book.language' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'language.' + row.locale | transloco }}</dd>
          </div>
        </dl>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as row) {
      <soz-admin-confirm
        [title]="'admin.subscriber.unsubscribe' | transloco"
        [text]="'admin.subscriber.unsubscribe.text' | transloco: { email: row.email }"
        [confirmLabel]="'admin.subscriber.unsubscribe' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="unsubscribe(row)"
      />
    }
  `,
})
export class AdminNewsletterPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly rows = signal<readonly SubscriberRow[]>([]);
  protected readonly shown = signal<SubscriberRow | null>(null);
  protected readonly asked = signal<SubscriberRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected searchDraft = '';
  protected readonly search = signal('');
  /** '' for the whole list, 'on' for the ones still subscribed, 'off' for the ones who left. */
  protected readonly filter = signal('on');

  /** The whole list at once, so the tiles can count it and the filter stays in the browser. */
  protected readonly result = load(() => this.api.subscribers(false));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'mail',
        tone: 'primary',
      },
      {
        key: 'on',
        label: this.transloco.translate('admin.subscriber.activeTile'),
        count: rows.filter((row) => !row.unsubscribed).length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
      {
        key: 'off',
        label: this.transloco.translate('admin.subscriber.unsubscribed'),
        count: rows.filter((row) => row.unsubscribed).length,
        icon: 'x-circle-fill',
        tone: 'bad',
      },
    ];
  });

  protected readonly shownRows = computed<readonly SubscriberRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches =
        needle === '' ||
        row.email.toLowerCase().includes(needle) ||
        (row.name ?? '').toLowerCase().includes(needle);
      const fits =
        this.filter() === '' ||
        (this.filter() === 'on' && !row.unsubscribed) ||
        (this.filter() === 'off' && row.unsubscribed);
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

  protected initials(row: SubscriberRow): string {
    return initialsOf(row.name, row.email);
  }

  protected label(row: SubscriberRow): string {
    if (row.unsubscribed) {
      return 'admin.subscriber.unsubscribed';
    }
    return row.confirmed ? 'admin.subscriber.confirmedYes' : 'admin.subscriber.confirmedNo';
  }

  /** What they asked to hear about, as one line. */
  protected interests(row: SubscriberRow): string {
    const parts: string[] = [];
    if (row.wantsBooks) {
      parts.push(this.transloco.translate('admin.subscriber.books'));
    }
    if (row.wantsEvents) {
      parts.push(this.transloco.translate('admin.subscriber.events'));
    }
    if (row.wantsOffers) {
      parts.push(this.transloco.translate('admin.subscriber.offers'));
    }
    return parts.length === 0 ? '—' : parts.join(' · ');
  }

  protected unsubscribe(row: SubscriberRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.unsubscribe(row.id).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.busy.set(false);
        this.asked.set(null);
      },
    });
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
