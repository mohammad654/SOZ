import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, of, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { CampaignDetail, CampaignForm } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { TextTabsComponent } from './text-tabs';
import { AdminHeaderComponent } from './admin-ui';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/**
 * One campaign, in four languages. It goes only to the readers who said yes to this interest, and
 * once it has gone out it is never rewritten (R8.1).
 */
@Component({
  selector: 'soz-admin-campaign-edit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    TextTabsComponent,
    LoadingComponent,
    ErrorStateComponent,
    NumberPipe,
    AdminHeaderComponent,
  ],
  template: `
    <soz-admin-header
      [title]="(isNew() ? 'admin.campaign.add' : 'admin.campaign.edit') | transloco"
      (refresh)="result.reload()"
    >
      <button type="button" class="btn btn-secondary btn-sm" (click)="back()">
        {{ 'action.back' | transloco }}
      </button>
    </soz-admin-header>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else {
      @if (problem()) {
        <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      @if (result.data(); as campaign) {
        <dl class="mt-6 d-grid gap-3 grid-sm-3">
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.campaign.status' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ 'campaignStatus.' + campaign.status | transloco }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.campaign.audience' | transloco }}</dt>
            <dd class="numeric mb-0 fs-xl">{{ campaign.audience | num }}</dd>
          </div>
          <div class="panel panel-round border border-line p-4">
            <dt class="eyebrow mb-1">{{ 'admin.campaign.sentAt' | transloco }}</dt>
            <dd class="mb-0 fs-lg">{{ campaign.sentAt ? moment(campaign.sentAt) : '–' }}</dd>
          </div>
        </dl>
      }

      @if (sent()) {
        <p class="mt-8 measure">{{ 'admin.campaign.readOnly' | transloco }}</p>
        <section class="mt-8 panel panel-round border border-line p-4">
          <h2 class="fs-lg">{{ 'admin.campaign.subject' | transloco }}</h2>
          <p class="mt-2">{{ subject()[language.code()] || subject()['nl'] || '–' }}</p>
          <h2 class="mt-6 fs-lg">{{ 'admin.campaign.body' | transloco }}</h2>
          <p class="mt-2 text-preline measure">
            {{ body()[language.code()] || body()['nl'] || '–' }}
          </p>
        </section>
      } @else {
        <form class="mt-8 d-flex flex-column gap-8" (ngSubmit)="save()">
          <label class="d-flex mw-xs flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.campaign.interest' | transloco }}</span>
            <select
              name="interest"
              [(ngModel)]="interest"
              class="form-select"
            >
              @for (value of interests; track value) {
                <option [value]="value">{{ 'interest.' + value | transloco }}</option>
              }
            </select>
          </label>

          <soz-text-tabs
            [label]="'admin.campaign.subject' | transloco"
            name="subject"
            [(values)]="subject"
          />
          <soz-text-tabs
            [label]="'admin.campaign.body' | transloco"
            name="body"
            [multiline]="true"
            [rows]="14"
            [(values)]="body"
          />

          <div class="d-flex flex-wrap align-items-center gap-4">
            <button
              type="submit"
              class="btn btn-primary btn-sm"
              [disabled]="saving()"
            >{{ 'action.save' | transloco }}</button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="back()">
              {{ 'action.cancel' | transloco }}
            </button>
          </div>
        </form>

        @if (!isNew()) {
          <section class="mt-8 panel panel-round border border-line p-4">
            <h2 class="fs-lg">{{ 'admin.campaign.send' | transloco }}</h2>
            <p class="mt-2 measure">
              {{ 'admin.campaign.sendExplained' | transloco: { readers: readers() | num } }}
            </p>
            @if (confirming()) {
              <div class="mt-4 d-flex flex-wrap align-items-center gap-4">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  [disabled]="saving()"
                  (click)="send()"
                >{{ 'admin.campaign.sendConfirm' | transloco }}</button>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  (click)="confirming.set(false)"
                >{{ 'action.cancel' | transloco }}</button>
              </div>
            } @else {
              <button
                type="button"
                class="mt-4 btn btn-secondary btn-sm"
                [disabled]="saving() || readers() === 0"
                (click)="confirming.set(true)"
              >{{ 'admin.campaign.send' | transloco }}</button>
            }
          </section>
        }
      }
    }
  `,
})
export class AdminCampaignEditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly interests = ['BOOKS', 'EVENTS', 'OFFERS'];
  protected readonly subject = signal<Record<string, string>>({});
  protected readonly body = signal<Record<string, string>>({});
  protected interest = 'BOOKS';

  protected readonly saving = signal(false);
  protected readonly confirming = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly campaignId = signal<number | null>(null);
  private filled = false;

  protected readonly isNew = computed(() => this.campaignId() === null);
  protected readonly sent = computed(() => this.result.data()?.status === 'SENT');
  protected readonly readers = computed(() => this.result.data()?.audience ?? 0);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const raw = params.get('id');
        const id = raw === null || raw === 'new' ? null : Number(raw);
        this.campaignId.set(id);
        return id === null ? of(null) : this.api.campaign(id);
      }),
    ),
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
    effect(() => {
      const campaign = this.result.data();
      if (campaign && !this.filled) {
        this.filled = true;
        this.fill(campaign);
      }
    });
  }

  private fill(campaign: CampaignDetail): void {
    this.subject.set({ ...campaign.subject.values });
    this.body.set({ ...campaign.body.values });
    this.interest = campaign.interest;
  }

  protected save(): void {
    const id = this.campaignId();
    const form: CampaignForm = {
      subject: this.subject(),
      body: this.body(),
      interest: this.interest,
    };
    this.run(id === null ? this.api.createCampaign(form) : this.api.updateCampaign(id, form), id === null);
  }

  protected send(): void {
    const id = this.campaignId();
    if (id === null) {
      return;
    }
    this.confirming.set(false);
    this.run(this.api.sendCampaign(id), false);
  }

  private run(call: Observable<CampaignDetail>, isCreate: boolean): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    call.subscribe({
      next: (campaign) => {
        this.saving.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
        if (isCreate) {
          void this.router.navigate(['/', this.language.code(), 'admin', 'campaigns', campaign.id]);
        } else {
          this.result.reload();
        }
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected moment(value: string): string {
    return formatDateTime(value, this.language.locale());
  }

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'campaigns']);
  }
}
