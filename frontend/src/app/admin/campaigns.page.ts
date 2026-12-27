import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { CampaignRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { PagerComponent } from '../ui/pager';
import { StatusLabelComponent } from '../ui/status-label';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { NumberPipe } from '../core/i18n/i18n.pipes';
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

/** Newsletter campaigns. A draft may still change; one that went out is kept as it was (§10). */
@Component({
  selector: 'soz-admin-campaigns-page',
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
    NumberPipe,
    AdminHeaderComponent,
    AdminTilesComponent,
    AdminBarComponent,
    AdminSizeComponent,
    PagerComponent,
    AdminSearchComponent,
    AdminConfirmComponent,
  ],
  template: `
    <soz-admin-header [title]="'admin.nav.campaigns' | transloco" (refresh)="refresh()">
      <a
        [routerLink]="['/', language.code(), 'admin', 'campaigns', 'new']"
        class="btn btn-primary btn-sm"
      >
        <soz-icon [name]="'plus'" [size]="16" />
        {{ 'admin.campaign.add' | transloco }}
      </a>
    </soz-admin-header>

    <soz-admin-tiles [tiles]="tiles()" [active]="status()" (picked)="pick($event)" />

    <soz-admin-bar [title]="'admin.campaign.table' | transloco">
      <soz-admin-size
        [fieldId]="'campaign-size'"
        [value]="list.size()"
        (valueChange)="list.setSize($event)"
      />
      <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply()">
        <soz-admin-search
          [fieldId]="'campaign-search'"
          [placeholder]="'admin.campaign.searchHint' | transloco"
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
    } @else if (shownRows(); as campaigns) {
      @if (campaigns.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.campaign.empty.title' | transloco"
          [description]="'admin.campaign.empty.description' | transloco"
        />
      } @else {
        <div class="table-card mt-4">
          <table class="soz-table w-100">
            <caption class="visually-hidden">{{ 'admin.nav.campaigns' | transloco }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'admin.campaign.subject' | transloco }}</th>
                <th scope="col">{{ 'admin.campaign.interest' | transloco }}</th>
                <th scope="col">{{ 'admin.campaign.status' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.campaign.readers' | transloco }}</th>
                <th scope="col">{{ 'admin.campaign.sentAt' | transloco }}</th>
                <th scope="col">{{ 'admin.text.missing' | transloco }}</th>
                <th scope="col" class="text-end">{{ 'admin.actions' | transloco }}</th>
              </tr>
            </thead>
            <tbody>
              @for (campaign of list.items(); track campaign.id) {
                <tr>
                  <td>
                    <a
                      [routerLink]="['/', language.code(), 'admin', 'campaigns', campaign.id]"
                      class="link fw-semibold"
                    >{{ subject(campaign) }}</a>
                  </td>
                  <td class="fs-sm">{{ 'interest.' + campaign.interest | transloco }}</td>
                  <td>
                    <soz-status
                      [label]="'campaignStatus.' + campaign.status | transloco"
                      [tone]="campaign.status === 'SENT' ? 'done' : 'wait'"
                    />
                  </td>
                  <td class="numeric text-end">{{ campaign.sentCount | num }}</td>
                  <td class="text-nowrap fs-sm">
                    {{ campaign.sentAt ? moment(campaign.sentAt) : '—' }}
                  </td>
                  <td class="fs-sm" dir="ltr">
                    {{ campaign.subject.missing.length === 0 ? '—' : campaign.subject.missing.join(', ') }}
                  </td>
                  <td>
                    <span class="d-flex align-items-center justify-content-end gap-1">
                      <button
                        type="button"
                        class="btn-icon btn-icon-info"
                        [attr.aria-label]="'admin.campaign.details' | transloco"
                        [title]="'admin.campaign.details' | transloco"
                        (click)="shown.set(campaign)"
                      >
                        <soz-icon [name]="'eye'" [size]="20" />
                      </button>
                      <a
                        class="btn-icon btn-icon-primary"
                        [routerLink]="['/', language.code(), 'admin', 'campaigns', campaign.id]"
                        [attr.aria-label]="'action.edit' | transloco"
                        [title]="'action.edit' | transloco"
                      >
                        <soz-icon [name]="'edit'" [size]="20" />
                      </a>
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        [disabled]="campaign.status !== 'DRAFT' || busy()"
                        [attr.aria-label]="'admin.campaign.delete' | transloco"
                        [title]="'admin.campaign.delete' | transloco"
                        (click)="asked.set(campaign)"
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

    @if (shown(); as campaign) {
      <soz-modal
        [title]="'admin.campaign.details' | transloco"
        [closeLabel]="'action.close' | transloco"
        [wide]="true"
        (closed)="shown.set(null)"
      >
        <div
          class="panel panel-round border border-line d-flex flex-wrap align-items-center justify-content-between gap-3 p-4 mb-3"
        >
          <span class="d-block min-w-0">
            <span class="eyebrow d-block mb-1">{{ 'admin.campaign.subject' | transloco }}</span>
            <span class="d-block fs-xl fw-semibold">{{ subject(campaign) }}</span>
          </span>
          <soz-status
            [label]="'campaignStatus.' + campaign.status | transloco"
            [tone]="campaign.status === 'SENT' ? 'done' : 'wait'"
          />
        </div>
        <dl class="mb-0 d-grid grid-2 gap-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.campaign.interest' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'interest.' + campaign.interest | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.campaign.readers' | transloco }}</dt>
            <dd class="numeric mb-0 fs-2xl">{{ campaign.sentCount | num }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.campaign.sentAt' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ campaign.sentAt ? moment(campaign.sentAt) : '—' }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.text.missing' | transloco }}</dt>
            <dd class="mb-0 fs-lg" dir="ltr">
              {{ campaign.subject.missing.length === 0 ? '—' : campaign.subject.missing.join(', ') }}
            </dd>
          </div>
        </dl>
        <a
          modalFooter
          class="btn btn-secondary btn-sm"
          [routerLink]="['/', language.code(), 'admin', 'campaigns', campaign.id]"
          (click)="shown.set(null)"
        >{{ 'admin.campaign.openFull' | transloco }}</a>
        <button modalFooter type="button" class="btn btn-danger btn-sm" (click)="shown.set(null)">
          {{ 'action.close' | transloco }}
        </button>
      </soz-modal>
    }

    @if (asked(); as campaign) {
      <soz-admin-confirm
        [title]="'admin.campaign.delete' | transloco"
        [text]="'admin.campaign.delete.text' | transloco: { subject: subject(campaign) }"
        [confirmLabel]="'admin.campaign.delete' | transloco"
        [busy]="busy()"
        (closed)="asked.set(null)"
        (confirmed)="remove(campaign)"
      />
    }
  `,
})
export class AdminCampaignsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly status = signal('');
  protected searchDraft = '';
  protected readonly search = signal('');
  protected readonly rows = signal<readonly CampaignRow[]>([]);
  protected readonly shown = signal<CampaignRow | null>(null);
  protected readonly asked = signal<CampaignRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  /** Every campaign at once, so the tiles can count them and the filter stays in the browser. */
  protected readonly result = load(() => this.api.campaigns(null));

  protected readonly tiles = computed<readonly AdminTile[]>(() => {
    const rows = this.rows();
    return [
      {
        key: '',
        label: this.transloco.translate('admin.filter.all'),
        count: rows.length,
        icon: 'send',
        tone: 'primary',
      },
      {
        key: 'DRAFT',
        label: this.transloco.translate('campaignStatus.DRAFT'),
        count: rows.filter((row) => row.status === 'DRAFT').length,
        icon: 'edit',
        tone: 'wait',
      },
      {
        key: 'SENT',
        label: this.transloco.translate('campaignStatus.SENT'),
        count: rows.filter((row) => row.status === 'SENT').length,
        icon: 'check-circle-fill',
        tone: 'ok',
      },
    ];
  });

  protected readonly shownRows = computed<readonly CampaignRow[]>(() => {
    const needle = this.search().toLowerCase();
    return this.rows().filter((row) => {
      const matches = needle === '' || this.subject(row).toLowerCase().includes(needle);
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
        title: this.transloco.translate('admin.nav.campaigns'),
        path: '/admin/campaigns',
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

  /** The subject in the language being read, and otherwise the first one that was written. */
  protected subject(campaign: CampaignRow): string {
    return (
      campaign.subject.values[this.language.code()] || campaign.subject.values['nl'] || '—'
    );
  }

  protected remove(campaign: CampaignRow): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.api.deleteCampaign(campaign.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asked.set(null);
        this.toasts.show(this.transloco.translate('admin.campaign.removed'), 'done');
        this.refresh();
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
