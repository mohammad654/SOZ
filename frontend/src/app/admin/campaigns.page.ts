import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/** The newsletter campaigns: what was written, who it went to and when (R8.1). */
@Component({
  selector: 'soz-admin-campaigns-page',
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
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1>{{ 'admin.nav.campaigns' | transloco }}</h1>
      <a
        [routerLink]="['/', language.code(), 'admin', 'campaigns', 'new']"
        class="min-h-[44px] bg-cloth px-4 py-2 text-paper"
      >{{ 'admin.campaign.add' | transloco }}</a>
    </div>

    <label class="mt-6 flex max-w-xs flex-col gap-1.5">
      <span class="text-sm font-medium">{{ 'admin.campaign.status' | transloco }}</span>
      <select
        name="status"
        [ngModel]="status()"
        (ngModelChange)="setStatus($event)"
        class="min-h-[44px] border border-line px-3 py-2"
      >
        <option value="">{{ 'admin.filter.all' | transloco }}</option>
        @for (value of statuses; track value) {
          <option [value]="value">{{ 'campaignStatus.' + value | transloco }}</option>
        }
      </select>
    </label>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if ((result.data() ?? []).length === 0) {
      <soz-empty-state
        class="mt-8 block"
        [title]="'admin.campaign.empty.title' | transloco"
        [description]="'admin.campaign.empty.description' | transloco"
      />
    } @else {
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'admin.nav.campaigns' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.campaign.subject' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.campaign.interest' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.campaign.status' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.campaign.readers' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.campaign.sentAt' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.text.missing' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (campaign of result.data() ?? []; track campaign.id) {
            <tr>
              <td>
                <a
                  [routerLink]="['/', language.code(), 'admin', 'campaigns', campaign.id]"
                  class="underline"
                >{{ campaign.subject.values[language.code()] || campaign.subject.values['nl'] || '–' }}</a>
              </td>
              <td>{{ 'interest.' + campaign.interest | transloco }}</td>
              <td>{{ 'campaignStatus.' + campaign.status | transloco }}</td>
              <td class="numeric text-end">{{ campaign.sentCount }}</td>
              <td>{{ campaign.sentAt ? moment(campaign.sentAt) : '–' }}</td>
              <td>
                @if (campaign.subject.missing.length === 0) {
                  <span>–</span>
                } @else {
                  <span dir="ltr">{{ campaign.subject.missing.join(', ') }}</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class AdminCampaignsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly statuses = ['DRAFT', 'SENT'];
  protected readonly status = signal('');

  protected readonly result = load(() =>
    this.api.campaigns(this.status() === '' ? null : this.status()),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.campaigns'),
        path: '/admin/campaigns',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected setStatus(value: string): void {
    this.status.set(value);
    this.result.reload();
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }
}
